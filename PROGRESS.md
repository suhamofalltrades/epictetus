# Epictetus development
- Pipeline in progress. Empty upstream main. Target a private stdio sidecar with local SQLite, quantized MiniLM and an explicit provider boundary.
- Next milestones are the desktop client and native packaging.

## 1 · Retrieval and provider boundary
Fresh venv and temporary DB on Linux, Python 3.12. All 3 tests passed. Top result matched on 4/4 tiny fixture queries, 0.479 s cold indexing, 0.021 s for four queries, 155.3 MiB peak test process RSS. Includes rename, deletion, unchanged hashes, exclusions, prompt redaction of paths, loopback protocol servers and cancellation. This is a regression sample, not a general relevance evaluation. Native installers have not been tested.

## 2 · Desktop client
- Production TypeScript/Vite build passed. Added Tauri stdio integration, native dialogs, onboarding, history, streaming Markdown/math/code, indexed passage previews, theme and retrieval settings.
- Playwright exercised a fresh Chromium profile, a real frozen engine, a temporary document and a loopback Ollama protocol fixture. Native IPC and picker are substituted in that test. The flow passed including model discovery, indexed evidence, citation opening and theme persistence.
- Found that this workspace's preinstalled Python needs an extra CA policy file when frozen. Confirmed the cause and switched distribution builds to stock managed CPython. Clean Python 3.12.16 venv tests passed (4/4 top results, 0.875 s index, 0.024 s search, 169.8 MiB peak during parallel compilation).
- Native compilation and installer verification pending.
