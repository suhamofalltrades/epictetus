# Epictetus

Ask questions about folders on your computer. Epictetus searches your files locally, sends the most relevant excerpts to a model you choose and lets you inspect each source alongside the answer.

[Download v0.2.0-preview.1](https://github.com/suhamofalltrades/epictetus/releases/tag/v0.2.0-preview.1) · [Self-host with Docker](SELF_HOSTING.md) · [Verification notes](PROGRESS.md)

**Unsigned preview.** Each desktop package includes CPython, ONNX Runtime and a quantized English MiniLM embedding model. Connect your own chat model. No Epictetus account or separate Python, Node.js or Docker installation is needed for desktop.

|System|Architecture|Package|
|---|---|---|
|Windows|x64|NSIS .exe|
|macOS|Apple silicon and Intel|.dmg|
|Debian-compatible Linux|ARM64 and x64|.deb|
|Docker on Linux or Docker Desktop|ARM64 and x64|docker load archive or Compose|

Windows on ARM has no native build. The Windows vector extension is only published for x64. 32-bit ARM is unsupported.

## Self-host on a computer or home server

For a quick build from this checkout, put a few non-sensitive files in a readable documents directory and connect a model endpoint accessible from Docker.

```sh
mkdir -p documents
docker compose up -d --build
docker compose exec epictetus cat /data/access-token
```

Open [localhost:8787](http://127.0.0.1:8787). The default endpoint is Ollama at host.docker.internal:11434. See the [single-owner deployment guide](SELF_HOSTING.md) for downloaded images, remote access, keys and read-only mounts.

## First conversation

1. Start a local Ollama server with a chat model or choose an OpenAI-compatible provider. Ollama takes the server root such as `http://127.0.0.1:11434`. For OpenAI-compatible servers use the API base including any version prefix, such as `http://127.0.0.1:1234/v1`.
2. Enter a key if required. Use **Test & discover** or enter the model ID directly. On servers without model listing, testing with a model ID may send a short “Reply OK” request.
3. On desktop, pick folders and wait for the scan. Ask a specific question. Click a numbered citation or a file chip to read the indexed passage. Adding a folder includes it in the shared library for all chats.
4. Open **Folders** to rescan, inspect warnings or remove a folder. Epictetus checks for changes at startup and every two minutes while idle. Changing the selection removes old index entries on the next successful scan. It never edits originals.

**Privacy.** Choose loopback inference for local-only operation and verify that your server keeps requests local. Remote providers receive the question, selected passages and up to four prior messages. When you switch URLs, messages sent to the old endpoint are excluded from new requests. Remote HTTP is unencrypted. Use HTTPS. Read [Security](SECURITY.md) before indexing private data.

## Controls

|Action|Shortcut|
|---|---|
|Commands and chat search|Ctrl or ⌘ K|
|New conversation|Ctrl or ⌘ N|
|Toggle sidebar|Ctrl or ⌘ B|
|Settings|Ctrl or ⌘ ,|
|Send / line break|Enter / Shift Enter|
|Stop a response or dismiss an open dialog|Escape|

Settings → Retrieval adjusts passage count and evidence characters. Settings → Appearance previews and saves palettes. Export a palette to get the JSON format. Import requires all ten tokens with six-digit hex colors. See [credits and licenses](licenses/NOTICE.md).

## Build from source

Use Node 24, stable Rust, uv and the [Tauri 2 platform prerequisites](https://v2.tauri.app/start/prerequisites/). Linux needs WebKitGTK 4.1 and a Secret Service session for keys. Windows uses WebView2. macOS uses the system WebKit framework.

```sh
uv python install 3.12
uv venv --managed-python --python 3.12
uv pip install -r requirements.txt
uv run --no-project python fetch_model.py
uv run --no-project python check.py
uv run --no-project python freeze.py
uv run --no-project python smoke.py
npm ci
npm run tauri -- dev
```

The build downloads two checksum-verified model files. Runtime does not contact a model registry. Re-run the freeze step after Python edits. To package, run `npm run tauri -- build --bundles deb` on Linux, substitute `nsis` on Windows or `dmg` on macOS. Output lives under `src-tauri/target/release/bundle`. Each platform builds its own Python engine.

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
