# Local API

Requests use JSON and a bearer session. All writes accept an optional `Idempotency-Key` scoped to the authenticated session identity, method and path. Reusing a key with another body returns 409. The loopback demo uses `POST /v1/auth/mock` with a synthetic numeric user ID. Disable mock authentication with `HISAB_MOCK=0` before any evaluation outside a trusted local environment.

| Area | Routes under /v1 |
|---|---|
| Sessions | `GET /config`, `POST /auth/mock`, `POST /auth/telegram` |
| Groups | `GET /groups`, `POST /groups`, `GET /groups/{g}?page=0`, `PATCH /groups/{g}/settings` |
| Activation | `POST /groups/{g}/members`, `POST /groups/{g}/members/{m}/invites`, `POST /claims`, `POST /claims/{c}/approve` |
| Ledger | `POST /groups/{g}/events`, `POST /groups/{g}/expenses/drafts`, `POST /expenses/{e}/{confirm,void,repost}` |
| Receipts | `POST /shares/{s}/{settlements,dispute}`, `POST /settlements/{s}/{confirm,reject,reverse}` |
| Rotation | `POST /groups/{g}/payer-selection`, `POST /events/{e}/payer-selection`, `POST /groups/{g}/availability` |
| Reports | `GET /groups/{g}/balances`, `GET /groups/{g}/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD` |
| Telegram | `POST /telegram/webhook`, `POST /mock/bot`, `POST /groups/{g}/remind` |
| Optional AI | `POST /groups/{g}/ai`, returns title and cents only |

The Group view includes delivery status and the last 20 mock messages for administrators. A mock chat ID takes the form `mock:-1001`. Save the chat binding before enabling named visibility. The mock review screen shows reactions to persisted jobs and never calls the Telegram API.
