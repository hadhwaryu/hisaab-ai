# 001 · Local runtime

Use Node 22, browser ES modules and SQLite for this loopback-first pilot. No dependencies are installed and one process owns ledger writes and job execution. Keep HTTP, identity, ledger, reporting, Telegram and optional AI in separate modules. This replaces the proposed FastAPI, React, PostgreSQL and separate worker stack for the local MVP. Preserve the kit diagrams as target architecture. A production deployment needs a separate review of storage, authentication, Telegram delivery and HTTPS.
