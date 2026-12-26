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

## 3 · Packaging and verification
- Compiled the Tauri release host and froze stock CPython 3.12.16, CPU ONNX Runtime, MiniLM, tokenizer and SQLite extension. Built an unsigned Linux amd64 Debian package on Debian 13 (80.96 MiB). Both the standalone engine and the copy extracted from the .deb passed fresh-profile indexing and deletion with a blank program search path. The packaged engine passed the Playwright chat flow at desktop and narrow widths.
- All five Python tests passed. Cold index 0.903 s, four searches 0.088 s, 4/4 top results and 159.3 MiB test process peak with native compilation running. Includes format checks, prompt isolation and POSIX no-follow reads. Production frontend build, Rust formatting and project lint passed.
- Implemented CI and tagged prerelease definitions for Linux, Windows and macOS. No publisher signing or Apple notarization. The local Tauri bundler warned while reapplying its bundle-type marker after retrying a failed cache write. This app does not use the updater.
- Remaining validation includes real OS installs and uninstall, WebKit/WebView2 interaction, native keychain and picker checks, real provider generation, large libraries, Windows and macOS packaging. Protocol tests use loopback fixtures. Resource measurements cover the test process only. No scanned PDF OCR. See ARCHITECTURE.md for more limitations.

## Retrieval follow-up
A repeatable challenge with 200 nearly identical files and 600 sections found 30/40 exact project IDs ranked first. Giving lexical hits priority when reciprocal rank scores tie raised this to 40/40. The Linux run took 5.44 s to index, 26 ms to rescan unchanged files, 5.2 ms per query and 113.8 MiB peak process RSS. This measures identifier lookup only. The five integration tests also passed, including the separate semantic sample.

## Published preview · v0.1.0-preview.1

- [Desktop CI](https://github.com/suhamofalltrades/epictetus/actions/runs/51845293813) and the [release workflow](https://github.com/suhamofalltrades/epictetus/actions/runs/51846087716) passed on commit 921fa6d. Linux amd64 DEB, Windows x64 NSIS and Apple silicon DMG builds are now verified at the packaging stage. All runners ran the clean environment, retrieval, benchmark and standalone engine checks.
- Downloaded all three [published installers](https://github.com/suhamofalltrades/epictetus/releases/tag/v0.1.0-preview.1) and independently verified their SHA-256 checksums. The engine extracted from the published Debian package passed the fresh-profile smoke test and Chromium chat integration test.
- Native graphical installs, keychains, native dialogs and real LLM inference remain unverified. No publisher signing or Apple notarization. CI reported action runtime deprecation warnings for the artifact actions.

## 0.2 · Web transport and retrieval polish
- Added an authenticated, single-owner server with a read-only library mount, persistent index, operator-managed provider settings and per-connection streaming. Kept native desktop dialogs and local IPC separate. Added container builds for Linux amd64 and arm64, native Debian arm64 and Intel Mac packaging.
- Chromium flows passed on desktop and at 390 px on the web, including invalid token handling, discovery, retrieval, citations and locking. Production TypeScript/Vite build, frozen engine smoke and five Python tests passed. The identifier challenge held at 40/40 with a 5.52 s index, 35 ms rescan and 103.4 MiB peak test process RSS.
- Verified real streaming and model listing with a loopback llama.cpp server and SmolLM2 135M Instruct Q4_K_M on synthetic text. The small model repeated the right date but added an unsupported location. Labeled retrieved evidence separately, tightened prompt wording and added a semantic relevance floor and lexical stop word filtering to reduce unrelated context. Outputs still need verification.

## ARM validation
The first native ARM64 container run exposed a 32-bit ELF library inside sqlite-vec 0.1.6's aarch64 wheel. Moved to 0.1.9 after verifying its AArch64 ELF header. An index created with 0.1.6 remained searchable and its entries could be removed with 0.1.9. Five tests and the 40/40 benchmark passed. Local Docker Compose passed access-control, mount and streaming checks on amd64.

## 0.2 verification
[Native container CI](https://github.com/suhamofalltrades/epictetus/actions/runs/51890816673) passed on Linux ARM64 and amd64 after the wheel correction. Both containers enforced an unprivileged UID and read-only library, rejected invalid tokens and foreign origins, and returned a streamed response from a fixture using indexed evidence. The Compose service also passed a local health check and the same access-control tests. An isolated Linux GNOME Secret Service session verified storage, lookup and deletion of a synthetic key through the frozen desktop process. Windows Credential Manager and Apple Keychain still need end-user verification.

The Linux ARM64 desktop build and extracted-engine smoke also passed after the wheel upgrade. Local native preflight used the prior Linux host with the updated engine in a temporary WebKitGTK/Xvfb profile. It discovered a real local model, selected a synthetic library through the GTK picker and indexed its document. Software rendering was required in the virtual display.

## Published preview · v0.2.0-preview.1

- [Desktop CI](https://github.com/suhamofalltrades/epictetus/actions/runs/51890816727) and [release packaging](https://github.com/suhamofalltrades/epictetus/actions/runs/51891137976) passed. Downloaded all five desktop installers and both Docker archives from the [release](https://github.com/suhamofalltrades/epictetus/releases/tag/v0.2.0-preview.1). All seven SHA-256 digests matched SHA256SUMS.
- Loaded the published amd64 Docker archive into Docker. The unprivileged container passed the read-only mount, authentication, origin, retrieval and streamed provider fixture tests.
- Launched the extracted amd64 Debian app in a fresh virtual Linux desktop profile. The app discovered the local llama.cpp model, indexed a document selected through GTK and showed a streamed answer with the expected courtyard and source. The small model also added unsolicited commentary. The packaged engine passed synthetic key storage, readback and deletion with GNOME Secret Service.
- A full system install and uninstall, Windows and macOS GUI and credential checks, and interactive ARM desktop testing remain unverified. Desktop packages are unsigned and macOS builds are not notarized.

## After 0.2 · Search and security

- Added provider-independent passage search and full conversation text matching. Seven backend tests passed, including a provider call guard, API key policy and response limit tests. The identifier challenge scored 40/40 with an 8.10 s index, 48 ms rescan, 9.6 ms average query and 106 MiB peak process RSS on Linux under concurrent build load.
- Rebuilt the standalone engine and verified indexing and deletion with a fresh profile. Clean npm installation, production build and npm audit passed with zero reported advisories after aligning KaTeX versions. Both Chromium flows passed, covering the desktop bridge with the frozen engine, math rendering, citations, mobile library and history search, invalid token rejection and locking.
- Tested the current frontend and backend layered on the published amd64 container runtime. Read-only mounts, an unprivileged user, security headers, origin and token checks, search and streamed chat passed. The isolated web preview also answered a question using a local llama.cpp model and sample documents after restart.
- Validated Compose, Python lint, changed TypeScript formatting, local documentation links and YAML parsing. Added screenshots, contribution templates, a changelog and dependency update configuration. Native installer builds and ARM checks for this revision run in GitHub Actions. This source update does not replace the previous packaged preview.

## Composer, compression and routing

- Added resized image and text attachments, removable previews, compact retrieval and saved desktop providers with an optional fallback. Added an operator-controlled backup for web sessions.
- Eight Python tests, frozen-engine fresh-profile smoke, production build and both Chromium flows passed. Verified canvas conversion and Ollama image payload through the browser fixture, OpenAI image formatting and retry boundaries in unit tests, and backup destination enforcement in a local server check. Compose configuration and Python lint passed. No live vision inference or new native installer validation in this pass.
- Identifier benchmark scored 40/40 with a 5.61 s index, 41 ms rescan, 5.1 ms average query and 103.2 MiB peak RSS. Compact mode uses character caps, so token savings vary by tokenizer and input.
- The separate private preview now uses checksum-verified Qwen2.5-1.5B-Instruct Q4_K_M with an 8,192-token context. The model correctly returned June 15, 10 am and Platform 2 for a two-part question about the sample museum. This text-only model is external to the application packages.

## Chat controls and voice

Removed compact mode from the composer, server and retrieval path. Added a searchable provider model list, a four-position thinking slider, browser dictation and local spoken replies. The preview answered the two-part museum question correctly using High with Qwen2.5, which receives evidence-checking instructions.

Nine backend tests, production build, standalone engine smoke and Chromium desktop and mobile flows passed. The identifier benchmark scored 40/40 with a 6.71 s index and 103.4 MiB peak RSS. Browser tests use simulated speech APIs. Physical microphones, voices, platform webview support and live native reasoning endpoints remain unverified.

## Model audio, general chat and animated controls

- Added direct WAV input and output for compatible Chat Completions models. Browser dictation remains available for text models. Added Auto, Chat and Library modes and spring animation with reduced-motion handling to all three range inputs.
- Eleven Python tests, three Chromium flows, the production build, lint and fresh-profile frozen-engine smoke passed. A synthetic Chromium microphone and loopback audio provider exercised model discovery, recording, submission, transcript rendering and the replay control. No physical microphone or commercial voice endpoint was tested.
- Qwen answered the capital question without passages and the museum question with the correct opening-day passage. Automatic routing is heuristic. The hybrid identifier benchmark scored 40/40 at 107.8 MiB peak process RSS under concurrent load. That benchmark covers explicit library search only.
