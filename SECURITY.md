# Security policy

Report vulnerabilities privately to the repository owner through GitHub private vulnerability reporting if enabled. Otherwise open an issue requesting a private contact channel without exploit details. Do not include keys, private excerpts, paths or databases. Security fixes target the latest main branch during preview.

## Data boundaries

- Local files are read only. Hidden names, common dependency folders, credential-like names, environment files, symlinks and junctions are excluded. Filters are heuristic. A secret embedded in an ordinary document can be retrieved. Choose narrow folders you trust. Avoid untrusted shared directories, especially on Windows where checking path identity cannot eliminate every concurrent filesystem race.
- The app stores extracted text, absolute paths, hashes and vectors in library.db in the Tauri app data directory for org.epictetus.desktop. Chats and passage snapshots live in webview local storage. Neither store is application-encrypted. Protect the OS account and disk. Removing a folder leaves prior conversations intact. Deletion is logical and does not securely erase prior bytes or backups.
- API keys use the system keychain. Use the connection settings to delete the current endpoint's key before switching endpoints, or remove the Epictetus entry in the OS keychain. A locked or missing credential store may prevent saving keys.
- A remote server sees the question, limited history and selected text. Even a local server can forward content elsewhere. Verify your provider, use HTTPS off-device and start a new chat before changing trust domains. Users are responsible for rights to send material.
- Treat output and citations as unverified. Prompt instructions reduce but cannot eliminate prompt injection. There is no tool execution path from answers. The app does not load model-provided images or open generated links.
- The parsers run with user privileges in the engine process. They are not a sandbox for hostile files. Keep dependencies current.
