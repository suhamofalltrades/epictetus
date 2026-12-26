FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS ui
WORKDIR /app
RUN --mount=type=bind,target=/source --mount=type=secret,id=ca \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    cp -r /source/src /source/package*.json /source/index.html /source/icon.svg /source/tsconfig.json /source/vite.config.ts . && \
    npm ci --no-audit --no-fund && npm run build && rm -rf node_modules /root/.npm

FROM --platform=$BUILDPLATFORM python:3.12-slim-bookworm AS model
WORKDIR /app
COPY fetch_model.py .
RUN --mount=type=secret,id=ca \
    if [ -f /run/secrets/ca ]; then export SSL_CERT_FILE=/run/secrets/ca; fi; \
    python fetch_model.py

FROM python:3.12-slim-bookworm
LABEL org.opencontainers.image.source="https://github.com/suhamofalltrades/epictetus" org.opencontainers.image.licenses="MIT"
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1
COPY requirements*.txt ./
RUN --mount=type=secret,id=ca \
    if [ -f /run/secrets/ca ]; then export PIP_CERT=/run/secrets/ca; fi; \
    sed '/^pyinstaller/d' requirements.txt > runtime.txt && \
    pip install --no-cache-dir --only-binary=:all: -r runtime.txt -r requirements-web.txt && \
    mkdir /data /documents && chown 10001:10001 /data && \
    python -c "import sqlite3,sqlite_vec,onnxruntime; sqlite_vec.load(sqlite3.connect(':memory:'))"
RUN --mount=type=bind,from=model,source=/app/backend/model,target=/model \
    --mount=type=bind,from=ui,source=/app/dist,target=/dist \
    --mount=type=bind,target=/source \
    mkdir backend && cp /source/backend/engine.py /source/backend/indexer.py /source/backend/server.py backend/ && \
    cp -r /model backend/ && cp -r /dist /source/licenses /source/LICENSE . && chmod -R a+rX /app
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["python","-c","import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/health', timeout=3)"]
CMD ["python","backend/server.py"]
