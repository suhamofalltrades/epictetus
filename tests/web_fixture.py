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


async def audio_models(request):
    return web.json_response(
        {
            "data": [
                {
                    "id": "test-speech",
                    "input_modalities": ["audio"],
                    "output_modalities": ["audio"],
                }
            ]
        }
    )


async def audio_chat(request):
    body = await request.json()
    data = body["messages"][-1]["content"][1]["input_audio"]["data"]
    assert data.startswith("UklGR") and body["model"] == "test-speech"
    return web.json_response(
        {
            "choices": [
                {"message": {"audio": {"data": data, "transcript": "Audio received"}}}
            ]
        }
    )


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp).resolve()
    docs = root / "docs"
    docs.mkdir()
    (docs / "notes.md").write_text("The train arrives at noon.")
    data = root / "data"
    data.mkdir()
    (data / "access-token").write_text(os.environ["TEST_TOKEN"])
    config = {"url": "http://127.0.0.1:1421", "provider": "Ollama", "model": ""}
    if os.getenv("TEST_AUDIO"):
        config.update(provider="OpenAI compatible", model="test-speech")
    app = create_app(data, docs, Path("dist"), config)
    app.router.add_get("/models", audio_models)
    app.router.add_post("/chat/completions", audio_chat)
    app.router.add_get("/api/tags", models)
    app.router.add_post("/api/chat", chat)
    web.run_app(app, host="127.0.0.1", port=1421)
