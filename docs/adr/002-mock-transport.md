# 002 · Mock Telegram transport

The local MVP writes group posts and reminders to SQLite. A projection keeps the original mock message ID, revision, retries and stale status. Telegram authentication and webhook verification are real protocol checks, while the outbound transport has no Telegram network client. The bot can be exercised from the Group tab or through a secret-verified webhook with a synthetic update. Group settings accept mock group IDs only. Live chat binding, bot registration, Telegram button URLs and on-device deep links are part of the approved pilot setup.

The ledger uses transactional SQLite JSON records with application-level relation checks and a write lock. Reports aggregate persisted ledger rows in the application. The included PostgreSQL model and API list are the original engineering target. [Local API coverage](../local-api.md) documents the implemented routes.

Optional Ollama and whisper-compatible endpoints accept bounded input on loopback. Model output may prefill title and amount only. The user picks payer and participants; the ordinary draft-review flow owns ledger writes.
