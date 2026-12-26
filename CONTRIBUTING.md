# Contributing

Start with the setup in [README](README.md). Keep changes focused and record behavior, scope and verification in [PROGRESS](PROGRESS.md). Use synthetic test documents and loopback providers. Never commit a real index, key, model weight, chat log or installer.

## Before a pull request

- Run `uv run --no-project python check.py` for extraction, retrieval quality, privacy, provider streams, cancellation, timings and peak process RSS where supported. Compare under similar CPU load and report corpus size.
- Run `uv run --no-project python benchmark.py` to check exact identifier ranking in a corpus of 200 near-duplicates and measure rescan overhead.
- Run `npm ci`, `npm run build`, `cargo fmt --check --manifest-path src-tauri/Cargo.toml` and a native build. The engine must be frozen before building the native host.
- After freezing, run `uv run --no-project python smoke.py`. This starts the engine with an empty executable search path and a new data directory. On Linux run `uv pip install -r requirements-web.txt`, `npx playwright install chromium` and `WEB_PYTHON="$PWD/.venv/bin/python" npx playwright test` after the production UI build. Set CHROME_BIN for an existing browser executable.
- Check keyboard focus, compact windows, both light and dark themes and remote disclosure. For release testing install on a clean OS account, exercise the native picker and keychain, stream and cancel against a real server, restart, remove a folder and uninstall. Report which checks you actually ran.

Run `docker build -t epictetus:0.2.0 .` and `bash tests/container.sh epictetus:0.2.0` to verify browser transport and container isolation. The CI matrix builds Debian, NSIS, DMG and Docker artifacts. A version tag beginning with v starts the prerelease workflow after all installer jobs pass. Check artifact signatures and platform prerequisites before treating a build as stable. No publisher certificates are configured by this project.
