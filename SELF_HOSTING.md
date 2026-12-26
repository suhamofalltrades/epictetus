# Self-host Epictetus

The web edition serves **one trusted owner and one library**. Anyone with the access token can retrieve excerpts and use your configured model. The token grants access to the entire mounted library. Do not use this for mutually untrusted users.

## Start with a downloaded image

Install Docker with Linux container support. Download the matching archive and SHA256SUMS from [Releases](https://github.com/suhamofalltrades/epictetus/releases). Choose amd64 for Intel or AMD x64, or arm64 for a 64-bit Raspberry Pi OS, Apple silicon or a Linux ARM64 server. Check the archive hash against SHA256SUMS before loading it.

The following example uses arm64, a local folder named documents and an Ollama server accessible from Docker Desktop. Replace the archive name for amd64. Put the documents you want to index in the folder before starting.

```sh
docker load -i Epictetus-docker-arm64.tar.gz
mkdir -p documents
docker run -d --name epictetus --restart unless-stopped \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  --tmpfs /tmp:size=64m,noexec,nosuid \
  -p 127.0.0.1:8787:8080 \
  --add-host host.docker.internal:host-gateway \
  --mount type=bind,source="$PWD/documents",target=/documents,readonly \
  --mount type=volume,source=epictetus-data,target=/data \
  -e LLM_URL=http://host.docker.internal:11434 \
  epictetus:0.2.0
docker exec epictetus cat /data/access-token
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787), enter the token and pick a model. The token file is generated on first startup, which can take several seconds. Keep it private. The browser keeps the connection open until you lock it, refresh or close the tab. Locking closes the session. It does not encrypt or erase local browser history.

## Use Compose

From a checkout, set DOCUMENTS to an existing absolute directory and set LLM_URL to a reachable provider. The Compose service binds to loopback and persists the token and search index in a named volume. It can use the image loaded above with `docker compose up -d --no-build`. To build from source instead, use the following commands.

```sh
export DOCUMENTS="$HOME/Documents/knowledge"
export LLM_URL=http://host.docker.internal:11434
docker compose up -d --build
docker compose exec epictetus cat /data/access-token
```

For an OpenAI-compatible service, use its API base including any version prefix. Set MODEL_ID if listing is unavailable. To supply a key, set LLM_KEY_FILE to an existing file **outside** the document library and load the secret override. Use a private path and grant read access to the container user. Keep these variables set when running subsequent Compose commands, or save the nonsecret settings and file paths in a local .env file.

```sh
export PROVIDER=openai
export LLM_URL=https://api.openai.com/v1
export LLM_KEY_FILE="$HOME/.config/epictetus/provider-key"
docker compose -f compose.yaml -f compose.key.yaml up -d --build
docker compose exec epictetus cat /data/access-token
```

## Networking and privacy

- The endpoint is resolved from inside the container. A server bound only to host loopback may be unreachable on Linux. A model in the same Docker network can use a service URL like `http://ollama:11434`. Avoid exposing unauthenticated model ports publicly.
- To connect from a different machine, leave Compose bound to loopback. Forward it using `ssh -N -L 8787:127.0.0.1:8787 user@host`, then browse to the local URL. If using a trusted HTTPS reverse proxy, preserve the original Host header including any port and forward WebSocket upgrades at /session. Serve at the root path. Plain HTTP outside loopback exposes tokens and document text.
- Credentials and endpoint settings come from the operator. The browser can select a model and tune retrieval. It cannot change server paths, the provider URL or the provider key. The endpoint receives your question, selected passages and limited same-endpoint chat history. Even a local endpoint may forward requests.
- The process runs as UID/GID 10001. The library must be readable by that user, including directory traversal permissions. Compose file-backed secrets use host permissions. If serving a private library, use dedicated groups or ACLs. Do not grant broad public access. Never mount the Docker socket.
- Changes are picked up every two minutes or via **Folders → Refresh index**. To add more sources, mount additional read-only directories beneath /documents. Use actual directories because links are skipped. Do not mount the index or credentials there.
- Check `docker compose ps` and `docker compose logs epictetus` for startup issues. Health checks confirm the web service is running. Model reachability and document warnings appear separately in the UI. Restart after changing the API key. Recreate the service after changing environment variables. Preserve the data volume across upgrades.
- The data volume contains extracted text, embeddings and the access token. Protect it like the originals. Stop the service and replace /data/access-token with a new random token of at least 32 characters to rotate it. Restart to disconnect prior sessions. Keep the file readable only by the container user.

## Upgrading from the 0.2 preview to main

Use HTTPS for provider keys outside the container's loopback interface, including host.docker.internal. The provider must support uncompressed responses. Rebuild with `docker compose up -d --build` to include the [changes on main](CHANGELOG.md). The published 0.2 archive contains the previous code. Only eight authenticated browser sessions can be active at once. Close unused tabs to free sessions.

## Optional backup provider on main

Set `FALLBACK_URL`, `FALLBACK_MODEL` and `FALLBACK_PROVIDER` (ollama or openai) alongside the primary provider variables. For authenticated providers use HTTPS, set `FALLBACK_KEY_FILE` to a readable secret file outside the library and add `-f compose.fallback.yaml` after the other Compose files. Rebuild and restart. Only the operator can configure the backup destination. The browser must select it in the model menu before requests can use it.

A backup request can include text, pictures and indexed material. Use a vision model for both routes when sending images. The WebSocket message limit is 4 MiB. Reverse proxies should permit upgrades and accommodate that size.
