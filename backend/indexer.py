import hashlib
import io
import os
import re
import sqlite3
import threading
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
import sqlite_vec
from tokenizers import Tokenizer

TYPES = set("pdf docx txt md markdown html htm csv py rs go java js jsx ts tsx c h cpp hpp cs rb php swift kt css scss vue svelte sql r lua dart scala ex sh bash yaml yml json toml xml ipynb".split())
IGNORE = set("node_modules target dist build vendor __pycache__ venv site-packages coverage out bower_components __pypackages__".split())
PRIVATE = re.compile(r"credential|secret|password|passwd|api[-_]?key|private[-_]?key|(^|[._-])(env|tokens?|id_rsa|id_ed25519)([._-]|$)", re.I)


def allowed(path):
    name = path.name.lower()
    return (not name.startswith('.') and name not in IGNORE and not PRIVATE.search(name)
            and not path.is_symlink() and not path.is_junction()
            and not getattr(path.lstat(), 'st_file_attributes', 0) & 0x406)


def sections(data, ext):
    if ext == "pdf":
        from pypdf import PdfReader
        for i, page in enumerate(PdfReader(io.BytesIO(data)).pages):
            yield f"Page {i+1}", page.extract_text() or ""
        return
    if ext == "docx":
        from docx import Document
        doc = Document(io.BytesIO(data))
        body = "\n".join(("# " if p.style and p.style.name.startswith("Heading") else "") + p.text for p in doc.paragraphs)
        for table in doc.tables:
            for row in table.rows:
                body += "\n" + " | ".join(c.text for c in row.cells)
    else:
        if b"\0" in data:
            return
        body = data.decode("utf-8-sig")
        if ext in ("html", "htm"):
            from bs4 import BeautifulSoup
            soup = BeautifulSoup(body, "html.parser")
            for tag in soup.find_all(re.compile("^h[1-6]$")):
                tag.insert(0, "# ")
                tag.replace_with(tag.get_text())
            body = soup.get_text("\n", strip=True)
    heading, lines = "", []
    for line in body.splitlines():
        if re.match(r"^(#{1,6} |(?:export |async )*(?:class|function|def|fn|struct|interface) )", line):
            if lines:
                yield heading, "\n".join(lines)
            heading, lines = line[:100], []
        lines.append(line)
    if lines:
        yield heading, "\n".join(lines)


class Index:
    def __init__(self, path):
        self.path = path
        self.lock = threading.Lock()
        self.session = None
        model = Path(__file__).parent / "model"
        self.tokenizer = Tokenizer.from_file(str(model / "tokenizer.json"))
        self.tokenizer.no_padding()
        self.tokenizer.no_truncation()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        self.options = options
        self.model = str(model / "model_quantized.onnx")
        with self.connect() as db:
            db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS files(path TEXT PRIMARY KEY, digest TEXT);
            CREATE TABLE IF NOT EXISTS chunks(id INTEGER PRIMARY KEY,path TEXT,section TEXT,body TEXT);
            CREATE INDEX IF NOT EXISTS by_path ON chunks(path);
            CREATE VIRTUAL TABLE IF NOT EXISTS keywords USING fts5(body, tokenize='porter unicode61');
            CREATE VIRTUAL TABLE IF NOT EXISTS vectors USING vec0(embedding float[384]);
            """)

    def connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.enable_load_extension(True)
        try:
            sqlite_vec.load(db)
        finally:
            db.enable_load_extension(False)
        return db

    def embed(self, text):
        with self.lock:
            if self.session is None:
                self.session = ort.InferenceSession(self.model, self.options, providers=["CPUExecutionProvider"])
            ids = np.array([self.tokenizer.encode(text[:4096]).ids[:256]], dtype=np.int64)
            feeds = dict(input_ids=ids, attention_mask=np.ones_like(ids), token_type_ids=np.zeros_like(ids))
            vector = self.session.run(None, {x.name: feeds[x.name] for x in self.session.get_inputs()})[0][0].mean(axis=0)
            return (vector / max(np.linalg.norm(vector), 1e-9)).astype("float32").tobytes()

    def chunks(self, data, ext):
        for title, body in sections(data, ext):
            # Keep paragraph boundaries where possible. Split long lines by actual WordPiece offsets.
            block = ""
            for para in re.split(r"\n\s*\n", body):
                for start in range(0, len(para), 8192):
                    part = para[start:start+8192].strip()
                    if not part:
                        continue
                    candidate = (block + "\n\n" + part).strip()
                    if len(self.tokenizer.encode(candidate).ids) <= 244 and len(candidate) <= 1500:
                        block = candidate
                        continue
                    if block:
                        yield title, block
                    while len(part) > 1500 or len(self.tokenizer.encode(part).ids) > 244:
                        offsets = self.tokenizer.encode(part, add_special_tokens=False).offsets
                        end = min(1500, offsets[239][1] if len(offsets)>239 else 1500)
                        cut = part.rfind("\n", end//2, end)
                        end = cut+1 if cut >= 0 else end
                        yield title, part[:end]
                        part = part[end:]
                    block = part
            if block:
                yield title, block

    @staticmethod
    def remove(db, path):
        for (i,) in db.execute("SELECT id FROM chunks WHERE path=?", (path,)):
            db.execute("DELETE FROM keywords WHERE rowid=?", (i,))
            db.execute("DELETE FROM vectors WHERE rowid=?", (i,))
        db.execute("DELETE FROM chunks WHERE path=?", (path,))
        db.execute("DELETE FROM files WHERE path=?", (path,))

    def sync(self, roots, progress=lambda *args: None, stop=lambda: False):
        db = self.connect()
        old = dict(db.execute("SELECT * FROM files"))
        paths, errors = set(), []
        for root in roots:
            base = Path(root)
            if not base.is_dir() or base.is_symlink() or base.is_junction():
                errors.append(f"Unavailable folder: {base}")
                continue
            for folder, dirs, names in os.walk(base, onerror=lambda e: errors.append(str(e))):
                if stop():
                    return
                directory = Path(folder)
                dirs[:] = [d for d in dirs if allowed(directory/d)]
                for name in names:
                    p = directory/name
                    if p.suffix[1:].lower() in TYPES and allowed(p) and p.is_file():
                        paths.add(str(p))
        with db:
            for missing in old.keys() - paths:
                self.remove(db, missing)
        for n, path in enumerate(sorted(paths)):
            if stop():
                return
            p = Path(path)
            progress(n, len(paths), p.name)
            try:
                if p.resolve(strict=True) != p.absolute() or not allowed(p):
                    raise ValueError("Linked path")
                with p.open("rb") as f:
                    data = f.read(16*1024**2+1)
                if len(data) > 16*1024**2:
                    raise ValueError("Over 16 MiB")
                digest = hashlib.sha256(data).hexdigest()
                if old.get(path) == digest:
                    continue
                rows = []
                for title, body in self.chunks(data, p.suffix[1:].lower()):
                    if stop():
                        return
                    rows.append((title, body, self.embed(body)))
                with db:
                    self.remove(db, path)
                    if rows:
                        db.execute("INSERT INTO files VALUES (?,?)", (path, digest))
                    for title, body, vector in rows:
                        i = db.execute("INSERT INTO chunks(path,section,body) VALUES (?,?,?)", (path,title,body)).lastrowid
                        db.execute("INSERT INTO keywords(rowid,body) VALUES (?,?)", (i, p.name+" "+title+" "+body))
                        db.execute("INSERT INTO vectors(rowid,embedding) VALUES (?,?)", (i,vector))
            except Exception as exc:
                with db:
                    self.remove(db,path)
                errors.append(f"{p.name}: {exc}")
        return {"count": db.execute("SELECT count(*) FROM files").fetchone()[0], "errors": errors[:10]}

    def search(self, query, limit=5, budget=6000):
        db = self.connect()
        scores = defaultdict(float)
        terms = " OR ".join('"'+t+'"' for t in re.findall(r"\w+",query)[:40])
        vec = self.embed(query)
        db.execute("BEGIN")
        ranks = [db.execute("SELECT rowid FROM vectors WHERE embedding MATCH ? AND k=40 ORDER BY distance", (vec,))]
        if terms:
            ranks.append(db.execute("SELECT rowid FROM keywords WHERE keywords MATCH ? ORDER BY rank LIMIT 40", (terms,)))
        for ranking in ranks:
            for rank,(i,) in enumerate(ranking,1):
                scores[i] += 1/(60+rank)
        result = []
        for i in sorted(scores,key=scores.get,reverse=True)[:limit]:
            path, section, body = db.execute("SELECT path,section,body FROM chunks WHERE id=?", (i,)).fetchone()
            if budget <= 0:
                break
            result.append(dict(path=path,section=section,body=body[:budget]))
            budget -= len(body)
        db.close()
        return result
