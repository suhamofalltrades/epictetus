#!/usr/bin/env bash
set -euo pipefail
docs=$(mktemp -d)
chmod 755 "$docs"
echo 'Meet in the north courtyard.' > "$docs/notes.md"
chmod 644 "$docs/notes.md"
id=$(docker run -d --read-only --cap-drop ALL --security-opt no-new-privileges --tmpfs /tmp --tmpfs /data:uid=10001,gid=10001 -v "$docs:/documents:ro" -e LLM_URL=http://127.0.0.1:11199 "$1")
trap 'docker logs "$id"; docker rm -f "$id"; unlink "$docs/notes.md"; rmdir "$docs"' EXIT
for i in {1..30}; do
  if docker exec "$id" python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/health')" 2>/dev/null; then break; fi
  sleep 1
done
docker exec -i "$id" python - < tests/container.py
