"""Single-owner web transport. Only the operator controls the filesystem and upstream."""

import asyncio
import contextlib
import os
import secrets
from pathlib import Path
from urllib.parse import urlsplit

from aiohttp import WSMsgType, web
from engine import Engine, endpoint


def read_secret(path):
    return path.read_text(encoding="utf-8").strip() if path.is_file() else ""


def operator_config():
    provider = os.getenv("PROVIDER", "ollama").lower()
    if provider not in ("ollama", "openai"):
        raise ValueError("PROVIDER must be ollama or openai")
    url = endpoint({"url": os.getenv("LLM_URL", "http://host.docker.internal:11434")})
    key = read_secret(Path("/run/secrets/llm_key"))
    backup = None
    if os.getenv("FALLBACK_URL"):
        secret = read_secret(Path("/run/secrets/fallback_key"))
        backup = dict(
            url=endpoint(dict(url=os.environ["FALLBACK_URL"])),
            model=os.environ["FALLBACK_MODEL"],
            provider="Ollama"
            if os.getenv("FALLBACK_PROVIDER", "ollama") == "ollama"
            else "OpenAI compatible",
            key=secret,
            useKey=bool(secret),
        )
        if not backup["model"]:
            raise ValueError("Set FALLBACK_MODEL")
    return dict(
        backup=backup,
        provider="Ollama" if provider == "ollama" else "OpenAI compatible",
        url=url,
        key=key,
        useKey=bool(key),
        model=os.getenv("MODEL_ID", ""),
    )


def public_backup(config):
    backup = config.get("backup")
    return {k: backup[k] for k in ("provider", "model", "url")} if backup else None


def command(raw, config):
    """Construct a new request, ignoring client paths, keys and provider fields."""
    if not isinstance(raw, dict) or raw.get("op") not in (
        "models",
        "search",
        "ask",
        "stop",
        "scan",
        "save",
    ):
        raise ValueError("Unknown operation")
    op = raw["op"]
    client = raw.get("config", {})
    if not isinstance(client, dict):
        raise ValueError("Invalid configuration")
    model = client.get("model", "")
    if not isinstance(model, str) or len(model) > 256:
        raise ValueError("Invalid model")
    safe = dict(
        config,
        model=model.strip() or config["model"],
        limit=int(client.get("limit", 5)),
        budget=int(client.get("budget", 6000)),
    )
    result = dict(op=op, config=safe)
    if op == "ask":
        backup = config.get("backup")
        if backup and raw.get("fallback") == public_backup(config):
            result["fallback"] = backup
        result.update(
            files=raw.get("files", []),
            effort=raw.get("effort"),
            recording=raw.get("recording"),
            mode=raw.get("mode"),
        )
    if op in ("ask", "search"):
        q = raw.get("q")
        history = raw.get("history", [])
        if (
            not isinstance(q, str)
            or not q.strip()
            or len(q) > 32000
            or not isinstance(history, list)
        ):
            raise ValueError("Use a question between 1 and 32,000 characters.")
        result.update(
            q=q,
            history=[
                m
                for m in history[-4:]
                if isinstance(m, dict)
                and isinstance(m.get("content"), str)
                and m.get("role") in ("assistant", "user")
            ],
        )
    return result


async def security_headers(request, response):
    response.headers.update(
        {
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
            "Referrer-Policy": "no-referrer",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
            "X-Frame-Options": "DENY",
            "Permissions-Policy": "camera=(), microphone=(self), geolocation=()",
            "Cross-Origin-Resource-Policy": "same-origin",
        }
    )


def create_app(data, documents, dist, config):
    data.mkdir(parents=True, exist_ok=True)
    if not documents.is_dir() or documents.is_symlink():
        raise ValueError("Mount a readable directory at /documents")
    token_file = data / "access-token"
    if not token_file.exists():
        with token_file.open("x") as file:
            file.write(secrets.token_urlsafe(32) + "\n")
        token_file.chmod(0o600)
    token = read_secret(token_file)
    if len(token) < 32:
        raise ValueError("Invalid access-token file")
    app = web.Application()
    app.on_response_prepare.append(security_headers)
    peers = set()
    state = {"name": "Preparing library", "n": 0, "total": 0}
    refresh = asyncio.Event()

    def broadcast(event, value):
        nonlocal state
        state = value
        for queue in list(peers):
            queue.put_nowait((event, value))

    async def lifecycle(app):
        loop = asyncio.get_running_loop()
        library.publish = lambda event, value: loop.call_soon_threadsafe(
            broadcast, event, value
        )

        async def watch():
            while True:
                refresh.clear()
                await library.handle(dict(op="scan", roots=[str(documents)]))
                with contextlib.suppress(TimeoutError):
                    await asyncio.wait_for(refresh.wait(), 120)

        task = asyncio.create_task(watch())
        yield
        library.generation += 1
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)

    library = Engine(data / "library.db")
    app.cleanup_ctx.append(lifecycle)

    async def session(request):
        try:
            origin = urlsplit(request.headers.get("Origin", ""))
        except ValueError:
            raise web.HTTPForbidden() from None
        if origin.scheme not in ("http", "https") or origin.netloc != request.host:
            raise web.HTTPForbidden()
        if len(peers) >= 8:
            raise web.HTTPServiceUnavailable()
        ws = web.WebSocketResponse(
            compress=False, heartbeat=30, max_msg_size=4 * 1024**2
        )
        await ws.prepare(request)
        try:
            auth = await ws.receive(timeout=10)
            if auth.type != WSMsgType.TEXT or not secrets.compare_digest(
                auth.data.encode(), token.encode()
            ):
                return await close(ws, 4001)
        except TimeoutError:
            return await close(ws, 4001)
        if len(peers) >= 8:
            return await close(ws, 1013)
        queue = asyncio.Queue()
        peers.add(queue)
        client = Engine(
            index=library.index, publish=lambda e, d: queue.put_nowait((e, d))
        )
        queue.put_nowait(
            (
                "session",
                dict(
                    backup=public_backup(config),
                    **{k: config[k] for k in ("provider", "url", "model")},
                ),
            )
        )
        queue.put_nowait(("index", state))

        async def send():
            while True:
                event, value = await queue.get()
                await ws.send_json(dict(event=event, data=value))

        sender = asyncio.create_task(send())
        task = None
        try:
            async for packet in ws:
                if packet.type != WSMsgType.TEXT:
                    break
                try:
                    msg = command(packet.json(), config)
                    op = msg["op"]
                    if op == "scan":
                        if "count" in state:
                            refresh.set()
                        else:
                            client.emit("index", state)
                    elif op == "stop":
                        if task and not task.done():
                            task.cancel()
                    elif op == "save":
                        # Browser saves model preferences locally. Never access a server keyring.
                        client.emit("saved", True)
                    elif task and not task.done():
                        raise ValueError("Wait for the current request to finish.")
                    else:
                        client.ready = library.ready
                        task = asyncio.create_task(client.handle(msg))
                except (TypeError, ValueError, OverflowError, RecursionError):
                    client.emit(
                        "error",
                        dict(
                            op="request",
                            message="Invalid or overlapping request. Check the model and question length.",
                        ),
                    )
        finally:
            peers.discard(queue)
            tasks = [sender] + ([task] if task else [])
            for pending in tasks:
                pending.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
        return ws

    async def close(ws, code):
        await ws.close(code=code)
        return ws

    async def home(request):
        return web.FileResponse(dist / "index.html")

    async def health(request):
        return web.json_response({"running": True})

    app.router.add_get("/", home)
    app.router.add_get("/health", health)
    app.router.add_get("/session", session)
    app.router.add_static("/assets", dist / "assets")
    return app


if __name__ == "__main__":
    os.umask(0o077)
    web.run_app(
        create_app(Path("/data"), Path("/documents"), Path("dist"), operator_config()),
        host="0.0.0.0",
        port=8080,
        access_log=None,
    )
