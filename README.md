<p align="center"><img src="icon.svg" width="68" alt=""></p>
<h1 align="center">Epictetus</h1>
<p align="center"><strong>Search your files locally. Ask questions with a model you choose.</strong></p>

[![Desktop CI](https://github.com/suhamofalltrades/epictetus/actions/workflows/ci.yml/badge.svg)](https://github.com/suhamofalltrades/epictetus/actions/workflows/ci.yml)
[![Container images](https://github.com/suhamofalltrades/epictetus/actions/workflows/images.yml/badge.svg)](https://github.com/suhamofalltrades/epictetus/actions/workflows/images.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-20644e)](LICENSE)

Epictetus combines keyword and semantic search across PDFs, Word documents, notes, spreadsheets in CSV format, HTML and source code. Connect Ollama or an OpenAI-compatible server for streamed answers with inspectable sources. Embeddings and the search index stay on the machine running Epictetus.

[Download v0.2.0-preview.1](https://github.com/suhamofalltrades/epictetus/releases/tag/v0.2.0-preview.1) · [Self-host with Docker](SELF_HOSTING.md) · [Verification notes](PROGRESS.md)

![Epictetus web workspace with a local model and three indexed documents](docs/workspace.png)

## Find a passage or ask a question

- **Search library** finds matching text without sending your query to the chat provider. Expand a result to read the indexed passage, section and file path. [View a search example](docs/search.png).
- **New chat** sends the question and selected evidence to your configured provider. Check the retrieved passages before relying on an answer.
- **Search chats** finds words in any question or reply. Press Ctrl or ⌘ K to open it.

The screenshots show the current source build with sample files. Library search, full conversation search and the latest [security changes](CHANGELOG.md) are on main. The packaged preview predates these changes.

## Composer and providers on main

- **Plus** attaches up to three files per question. Use JPEG, PNG or WebP with a vision model. Images are resized to 1,280 pixels on the long edge or smaller and converted to JPEG. Text attachments support UTF-8 TXT, Markdown, CSV, JSON, Python, JavaScript and TypeScript up to 8,000 characters each. Text is saved with the chat. Images are sent once.
- [**Think**](docs/thinking.png) opens a slider with Auto, Low, Medium and High. Auto leaves the provider defaults alone. Explicit levels send reasoning effort to recognized OpenAI-compatible o1, o3, o4, GPT-5 and GPT-OSS model IDs, or the think setting to Ollama GPT-OSS. Other models receive evidence-checking guidance. Actual reasoning support depends on the endpoint. Choose Auto if a model rejects the setting.
- **Auto, Chat and Library** control retrieval. Auto answers ordinary questions directly and checks the index for relevant matches when needed. Use Chat to skip folder lookup or Library to always search. Earlier messages and explicit attachments can still be included.
- **Model voice** appears when the selected OpenAI-compatible chat model supports audio in both directions. Look for the Voice badge. Use the waveform button to record up to 30 seconds. Preview or discard the clip before sending. The response plays in the model's voice and its transcript appears in chat. Audio turns skip library lookup and fallback. This requires HTTPS or localhost and microphone access.
- **Browser voice** opens from the waveform button for text models. Dictate a message, review it and press Send. Replies play through a local system voice while voice mode stays open. Use Stop or close the panel to end playback. Browser recognition requires a secure context and microphone permission. Some browsers need a local language pack or permission to use an external speech service. Use keyboard dictation if recognition is unavailable.
- **Current model** in the chat header refreshes the provider list. Search and select a model to use on the next turn without clearing the chat. A server without discovery can still use the manually configured model.
- **Model menu** switches desktop providers saved in Settings → Connection. Save a second URL to enable the fallback selector. Desktop remembers up to ten distinct URLs. See [server configuration](SELF_HOSTING.md) for Docker.
- Fallback starts off. When enabled it retries once on a connection failure, timeout, rate limit, server error or empty answer before any text arrives. The backup receives the question, evidence and attachments without earlier turns. A retry may be billed separately.

## Desktop and Docker downloads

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

**Privacy.** Choose loopback inference for local-only operation and verify that your server keeps requests local. Remote providers receive the question, selected passages and up to four prior messages. When you switch URLs, messages sent to the old endpoint are excluded from new requests. Remote HTTP is unencrypted. The current source build requires HTTPS for API keys outside loopback. Read [Security](SECURITY.md) before indexing private data.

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
