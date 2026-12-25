"""Freeze Python and the checked MiniLM artifacts alongside the desktop client."""

import os
import subprocess
import sys
from pathlib import Path

subprocess.check_call([sys.executable, "fetch_model.py"])
os.environ.setdefault("PYINSTALLER_CONFIG_DIR", str(Path("build").resolve()))
subprocess.check_call(
    [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--onedir",
        "--distpath",
        "src-tauri",
        "--add-data",
        "backend/model:model",
        "--collect-all",
        "sqlite_vec",
        "--collect-binaries",
        "onnxruntime",
        "--collect-submodules",
        "keyring.backends",
        "--copy-metadata",
        "keyring",
        "--exclude-module",
        "sympy",
        "--exclude-module",
        "huggingface_hub",
        "--exclude-module",
        "tkinter",
        "backend/engine.py",
    ]
)
