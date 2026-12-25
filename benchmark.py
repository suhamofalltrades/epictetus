"""Regression benchmark for RRF ties on nearly identical project files."""

import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))
from indexer import Index

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory).resolve() / "docs"
    root.mkdir()
    for i in range(200):
        (root / f"record-{i}.md").write_text(
            (
                f"# Project QX{i:05d}\n\nTeam {i} tracks the status of its current projects "
                f"in a local archive.\n\nThe next review date is June {i % 28 + 1}.\n\n"
            )
            * 3
        )
    db = root.parent / "bench.db"
    idx = Index(db)
    start = time.perf_counter()
    assert idx.sync([root]) == {"count": 200, "errors": []}
    built = time.perf_counter()
    assert idx.sync([root]) == {"count": 200, "errors": []}
    synced = time.perf_counter()
    hits = sum(
        idx.search(f"QX{i:05d}")[0]["path"].endswith(f"record-{i}.md")
        for i in range(0, 200, 5)
    )
    print(
        f"Index {built - start:.2f}s, unchanged rescan {synced - built:.3f}s, top 1 {hits}/40, average {(time.perf_counter() - synced) / 40:.4f}s, db {db.stat().st_size} bytes"
    )
    if sys.platform != "win32":
        import resource

        print(
            f"Peak RSS {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (1024**2 if sys.platform == 'darwin' else 1024):.1f} MiB"
        )
    if hits != 40:
        raise SystemExit("Exact identifier retrieval regressed")
