"""A real web app with a temporary library and a loopback model fixture."""

import os
import tempfile
from pathlib import Path

from aiohttp import web
from server import create_app


async def models(request):
    return web.json_response({"models": [{"name": "local-test"}]})


async def chat(request):
    body = await request.json()
    assert "noon" in body["messages"][-1]["content"]
    return web.Response(text='{"message":{"content":"At **noon** [1]."},"done":true}\n')


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp).resolve()
    docs = root / "docs"
    docs.mkdir()
    (docs / "notes.md").write_text("The train arrives at noon.")
    data = root / "data"
    data.mkdir()
    (data / "access-token").write_text(os.environ["TEST_TOKEN"])
    config = {"url": "http://127.0.0.1:1421", "provider": "Ollama", "model": ""}
    app = create_app(data, docs, Path("dist"), config)
    app.router.add_get("/api/tags", models)
    app.router.add_post("/api/chat", chat)
    web.run_app(app, host="127.0.0.1", port=1421)
