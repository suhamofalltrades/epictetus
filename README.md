# Epictetus

Ask questions about folders on your computer. Epictetus searches your files locally, sends the most relevant excerpts to a model you choose and lets you inspect each source alongside the answer.

[Download Epictetus v0.1.0-preview.1](https://github.com/suhamofalltrades/epictetus/releases/tag/v0.1.0-preview.1) · [SHA-256 checksums](https://github.com/suhamofalltrades/epictetus/releases/download/v0.1.0-preview.1/SHA256SUMS)

**Unsigned preview.** See [progress and platform verification](PROGRESS.md) before installing. Packages are available for Debian-compatible Linux x64, Windows x64 and Apple silicon macOS. The desktop bundle includes CPython, ONNX Runtime and a quantized English MiniLM embedding model. An inference server with a chat model is required. No Epictetus account, telemetry, Node.js, Python installation or Docker is required to use a packaged build.

## First conversation

1. Start a local Ollama server with a chat model or choose an OpenAI-compatible provider. Ollama takes the server root such as `http://127.0.0.1:11434`. For OpenAI-compatible servers use the API base including any version prefix, such as `http://127.0.0.1:1234/v1`.
2. Enter a key if required. Use **Test & discover** or enter the model ID directly. On servers without model listing, testing with a model ID may send a short “Reply OK” request.
3. Pick folders and wait for the scan. Ask a specific question. Click a numbered citation or a file chip to read the indexed passage. Adding a folder includes it in the shared library for all chats.
4. Open **Folders** to rescan, inspect warnings or remove a folder. Epictetus checks for changes at startup and every two minutes while idle. Changing the selection removes old index entries on the next successful scan. It never edits originals.

**Privacy.** Choose loopback inference for local-only operation and verify that your server keeps requests local. Remote providers receive the question, selected passages and up to four prior messages. Changing providers in an existing conversation can disclose previous answers. Remote HTTP is unencrypted. Use HTTPS. Read [Security](SECURITY.md) before indexing private data.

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
