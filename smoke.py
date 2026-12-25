"""Drive a standalone engine with a fresh profile and no interpreter on PATH."""

import json
import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

binary = Path(
    sys.argv[1]
    if len(sys.argv) > 1
    else "src-tauri/engine/engine" + (".exe" if os.name == "nt" else "")
).resolve()
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp).resolve()
    folder = root / "knowledge"
    folder.mkdir()
    doc = folder / "notes.md"
    doc.write_text("# Safety\nThe emergency meeting point is the north courtyard.")
    env = {
        k: v
        for k, v in os.environ.items()
        if k.upper()
        not in {"PATH", "PYTHONHOME", "PYTHONPATH", "VIRTUAL_ENV", "LD_LIBRARY_PATH"}
    }
    env["PATH"] = str(root)
    with subprocess.Popen(
        [binary, root / "state"],
        cwd=root,
        env=env,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    ) as proc:
        watchdog = threading.Timer(90, proc.kill)
        watchdog.start()
        try:
            for count in (1, 0):
                proc.stdin.write(
                    json.dumps({"op": "scan", "roots": [str(folder)]}) + "\n"
                )
                proc.stdin.flush()
                for line in proc.stdout:
                    event = json.loads(line)
                    if event["event"] == "index" and "count" in event["data"]:
                        assert event["data"] == {"count": count, "errors": []}, event
                        break
                else:
                    raise RuntimeError("Engine exited before indexing completed")
                if count:
                    assert doc.read_text().endswith("north courtyard.")
                    doc.unlink()
            proc.stdin.close()
            assert proc.wait(timeout=10) == 0
        finally:
            watchdog.cancel()
            if proc.poll() is None:
                proc.kill()
print("Standalone engine passed fresh-profile indexing and deletion")
