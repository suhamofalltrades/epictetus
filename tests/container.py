"""Run against a new container via docker exec. No network beyond loopback."""

import asyncio
import json
import os
from pathlib import Path

import aiohttp
from aiohttp import web


async def main():
    assert os.geteuid() != 0
    assert not os.access("/documents", os.W_OK)
    assert not os.access("/app", os.W_OK)

    async def models(request):
        return web.json_response({"models": [{"name": "test"}]})

    async def chat(request):
        body = await request.json()
        assert "north courtyard" in body["messages"][-1]["content"]
        assert "/documents" not in json.dumps(body)
        return web.Response(
            text='{"message":{"content":"The north courtyard [1]."},"done":true}\n'
        )

    provider = web.Application()
    provider.router.add_get("/api/tags", models)
    provider.router.add_post("/api/chat", chat)
    runner = web.AppRunner(provider)
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", 11199).start()
    url = "http://127.0.0.1:8080"
    async with aiohttp.ClientSession() as http:
        async with http.get(url) as home:
            assert home.status == 200 and "Content-Security-Policy" in home.headers
            assert home.headers["X-Frame-Options"] == "DENY"
            assert home.headers["Cross-Origin-Resource-Policy"] == "same-origin"
            assert 'id="root"' in await home.text()
        async with http.get(url + "/documents/notes.md") as document:
            assert document.status == 404
        try:
            await http.ws_connect(url + "/session", origin="https://unrelated.invalid")
        except aiohttp.WSServerHandshakeError as e:
            assert e.status == 403
        else:
            raise AssertionError("Foreign origin accepted")
        async with http.ws_connect(url + "/session", origin=url) as ws:
            await ws.send_str("incorrect")
            assert (await ws.receive()).data == 4001
        async with http.ws_connect(url + "/session", origin=url) as ws:
            await ws.send_str(Path("/data/access-token").read_text().strip())
            assert (await ws.receive_json())["event"] == "session"
            while True:
                item = await ws.receive_json()
                if "count" in item["data"]:
                    assert item["data"] == {"count": 1, "errors": []}, item
                    break
            config = {
                "model": "test",
                "url": "https://unrelated.invalid",
                "key": "unauthorized",
                "useKey": True,
            }
            await ws.send_json(
                {"op": "search", "q": "north courtyard", "config": config}
            )
            hit = await ws.receive_json()
            assert hit["event"] == "matches" and "courtyard" in hit["data"][0]["body"]
            await ws.send_json({"op": "models", "config": config})
            assert (await ws.receive_json())["data"] == ["test"]
            await ws.send_json(
                {"op": "ask", "q": "Where do we meet?", "config": config}
            )
            src = await ws.receive_json()
            assert (
                src["event"] == "sources"
                and src["data"][0]["path"] == "/documents/notes.md"
            ), src
            assert (await ws.receive_json())["data"] == "The north courtyard [1]."
            assert (await ws.receive_json())["event"] == "done"
    await runner.cleanup()
    print("Web access controls, mounted library and streamed provider response passed")


asyncio.run(asyncio.wait_for(main(), 60))
