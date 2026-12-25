# Epictetus development
- Pipeline in progress. Empty upstream main. Target a private stdio sidecar with local SQLite, quantized MiniLM and an explicit provider boundary.
- Next milestones are the desktop client and native packaging.

## 1 · Retrieval and provider boundary
Fresh venv and temporary DB on Linux, Python 3.12. All 3 tests passed. Top result matched on 4/4 tiny fixture queries, 0.479 s cold indexing, 0.021 s for four queries, 155.3 MiB peak test process RSS. Includes rename, deletion, unchanged hashes, exclusions, prompt redaction of paths, loopback protocol servers and cancellation. This is a regression sample, not a general relevance evaluation. Native installers have not been tested.
