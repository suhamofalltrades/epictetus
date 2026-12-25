# Architecture

## Process boundary

Tauri 2 owns the window, native dialogs and a single child process. The React webview calls a Rust command that writes one JSON object per line to the engine. A reader thread forwards typed events on the private Tauri event bus. The engine listens on stdin only. Closing the pipe ends its read loop. No HTTP port, shell plugin or model-callable tools exist. A save dialog restricts theme export to user-selected JSON files.

The UI stores conversations, source snapshots, paths, preferences and endpoint metadata in the local webview profile. The only persisted credential is the API key in the system credential store under service Epictetus and the normalized endpoint URL. Temporary key input crosses local IPC to the engine. The provider client disables environment proxies and redirects.

## Library lifecycle

A serialized indexing worker enumerates visible supported files. Changing the folder selection invalidates older scans. Omitted paths are purged, including unavailable roots. SHA-256 identifies unchanged bytes. A rename removes the old path and embeds the new path again. Chunks, FTS postings, vec0 rows and file digests change within one transaction per file. A failed extraction clears stale results for that file. WAL permits independent read snapshots. Scans block new questions until complete, so a removed folder cannot contribute stale passages during a refresh.

PDF pages, DOCX headings and tables, HTML headings, CSV row groups, Markdown headings and common code declarations guide boundaries. Plain text uses paragraph boundaries. Long spans split by WordPiece offsets and line breaks. The CPU-only embedding session starts lazily, uses two intra-op threads with spinning disabled, mean pools token states and normalizes each 384-float vector. No network embedding API exists.

## Query lifecycle

FTS5 ranks up to 40 matches using Porter tokenization. sqlite-vec retrieves up to 40 nearest vectors by L2 distance. Reciprocal rank fusion sums `1 / (60 + rank)` at one-based ranks. The engine sends at most the configured evidence characters in rank order, truncating the final passage. This budget excludes the question, instructions, JSON framing and four preceding messages capped at 1,800 characters each. A character budget cannot guarantee fit in a particular model's token window.

Only numeric IDs and excerpt text enter the evidence array. The system prompt labels it untrusted. Ollama streams newline-delimited JSON and compatible chat completions stream SSE. Cancelling the asyncio task closes the HTTP stream. Providers may continue generating on their side. Markdown skips raw HTML and blocks model-provided images and navigation. Citation chips open the saved source snapshot even after files change.

## Limitations

The model is English-oriented. Scanned PDFs require external OCR. Text must decode as UTF-8. Files over 16 MiB and DOCX archives expanding past 64 MiB are skipped. Large PDFs may still use substantial memory. Every scan reads candidate contents and does not reuse vectors across renames. The index has no relevance threshold, so unrelated nearest neighbors may be sent. A citation records the selected passage and does not verify a claim. Webview storage quotas limit chat history. A crash of the engine requires restarting the app.
