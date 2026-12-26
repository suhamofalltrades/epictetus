# Security policy

Report vulnerabilities privately to the repository owner through GitHub private vulnerability reporting if enabled. Otherwise open an issue requesting a private contact channel without exploit details. Do not include keys, private excerpts, paths or databases. Security fixes target the latest main branch during preview.

## Desktop data boundaries

- Local files are read only. Hidden names, common dependency folders, credential-like names, environment files, symlinks and junctions are excluded. Filters are heuristic. A secret embedded in an ordinary document can be retrieved. Choose narrow folders you trust. Avoid untrusted shared directories, especially on Windows where checking path identity cannot eliminate every concurrent filesystem race.
- The app stores extracted text, absolute paths, hashes and vectors in library.db in the Tauri app data directory for org.epictetus.desktop. Chats and passage snapshots live in webview local storage. Neither store is application-encrypted. Protect the OS account and disk. Removing a folder leaves prior conversations intact. Deletion is logical and does not securely erase prior bytes or backups.
- API keys use the system keychain. Use the connection settings to delete the current endpoint's key before switching endpoints, or remove the Epictetus entry in the OS keychain. A locked or missing credential store may prevent saving keys.
- A remote server sees the question, limited history and selected text. Even a local server can forward content elsewhere. Verify your provider, use HTTPS off-device and start a new chat before changing trust domains. Users are responsible for rights to send material.
- Treat output and citations as unverified. Prompt instructions reduce but cannot eliminate prompt injection. There is no tool execution path from answers. The app does not load model-provided images or open generated links.
- The parsers run with user privileges in the engine process. They are not a sandbox for hostile files. Keep dependencies current.

## Docker

The web edition is a single-owner service. The access token authorizes the entire library and use of the server's provider. Use the default loopback binding, a trusted SSH tunnel or HTTPS. Protect the index volume and browser profile. Locking the web interface closes its socket but does not erase the browser profile. A browser on a shared machine is unsuitable for sensitive libraries. Read [the deployment guide](SELF_HOSTING.md) before exposing any port.

## Additional controls on main

API keys require HTTPS except on localhost, 127.0.0.1 and ::1. Plain HTTP without a key can still expose documents on the network. Provider discovery is limited to 2 MiB and chat streams to 8 MiB, with a 512 KiB event limit and 128,000 characters per answer. Providers must honor the identity encoding request. These limits do not sandbox the provider or document parser.

The indexer rejects files with multiple hard links. Library search runs on the indexing machine without calling the chat provider. In web mode the query and passages still cross the browser-to-server connection. Authenticated web sessions are capped at eight. Apply connection and request rate limits at a trusted reverse proxy before allowing remote access.

## Attachments and fallback

Manual attachments bypass library filename filtering. Inspect each file before sending. The client converts images to JPEG and excludes image bytes from stored chats. Uploaded text becomes evidence in the saved chat. Models may repeat sensitive details in answers. Neither attachment type is added to the folder index. The provider may retain inputs. Opting into a backup allows the current question and all its evidence and files to reach a second service on retry, even when a primary request times out after delivery. This can incur charges at both providers.

## Model audio

For compatible audio models, pressing Send audio sends a mono WAV recording and recent same-endpoint conversation context directly to the selected provider through the engine. No separate speech service is used. Recordings and returned WAVs are transient. Chat history retains a voice-message marker and the assistant transcript. Provider retention rules still apply. Automatic routing is heuristic. For a general conversation without new library retrieval, select Chat. Start a fresh conversation to exclude prior context.

## Browser voice for text models

Microphone access is restricted to the same origin in the web edition. Speech recognition uses the browser or webview. Epictetus requests on-device recognition by default where supported. Allowing browser speech services may transmit audio to the browser vendor independently of the chat endpoint. Epictetus sends the reviewed transcript as an ordinary message only after you press Send. Spoken responses use a local voice and may expose library content to people nearby. Close voice mode before discussing sensitive information.
