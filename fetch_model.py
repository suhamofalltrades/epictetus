"""Build-time only. Check both model artifacts before packaging."""

from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

base = "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/"
folder = Path("backend/model")
folder.mkdir(parents=True,exist_ok=True)
for name, digest in {
    "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
}.items():
    path = folder / Path(name).name
    data = (
        path.read_bytes() if path.exists() else urlopen(base + name, timeout=180).read()
    )
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"Invalid checksum for {name}")
    path.write_bytes(data)
