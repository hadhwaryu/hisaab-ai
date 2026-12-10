# API and bot contracts
All routes under /v1; JSON; authenticated actor derived from validated Telegram initData or bot update, never caller-supplied actor. Group-scoped authorization. Mutations accept Idempotency-Key. Errors: 400 validation, 401 auth, 403 permission, 404 inaccessible, 409 conflict, 429 rate limit. Paginate history.
| Method/path | Purpose |
|---|---|
| POST /auth/telegram | Verify initData and issue short session |
| POST /groups | Create group |
| POST /groups/{g}/members | Admin adds placeholder |
| POST /groups/{g}/members/{m}/invites | Issue claim token |
| POST /claims | Request identity binding |
| POST /claims/{id}/approve | Admin approves |
| POST /groups/{g}/events | Create event and attendees |
| POST /groups/{g}/expenses/drafts | Manual or parsed draft |
| POST /expenses/{id}/confirm | Validate and commit |
| GET /groups/{g}/balances | Authorized balance view |
| POST /shares/{id}/settlements | Report repayment |
| POST /settlements/{id}/confirm | Creditor/admin attestation |
| POST /settlements/{id}/reject | Reject report |
| POST /shares/{id}/dispute | Pause reminders |
| POST /events/{id}/payer-selection | Select eligible payer |
| GET /groups/{g}/analytics | Period/category/member filters |
| PATCH /groups/{g}/settings | Admin preferences |
| POST /telegram/webhook | Secret-verified update ingestion |
Draft example: {"event_id":"uuid","payer_member_id":"uuid","amount_cents":42000,"currency":"USD","split_type":"equal","participant_ids":["uuid1","uuid2"]}. Confirmation returns expense ID, shares and notification routing status. Settlement request includes amount_cents and optional external reference; no bank credentials.
Bot: /start, /add, /next, /random, /balance, /settle, /pending, /stats, /dashboard, /help. Group commands respect bot privacy mode; use explicit commands or replies, not ambient message surveillance. Admin can use private bot to record group expenses. Group chat binding requires admin verification. Callback actions verify actor, group and expiry. No private payment reminders; private bot replies to user-initiated commands are permitted. Payment links only when verified supported; otherwise display payment instructions.
