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

## Mini App launches and mock callbacks

- `GET /v1/mini-app/launch?start=...` resolves an authenticated `group_<uuid>`, `expense_<uuid>` or `pay_<uuid>` target. An expense link works even when the expense is outside the current history page. A payment link opens only for the debtor while an undisputed balance is available to report.
- Mock group messages expose Bot API-shaped `reply_markup.inline_keyboard` rows. The preview maps the URL button’s `startapp` value to a same-origin launch. Telegram authentication uses `start_param` from verified initData.
- `POST /v1/mock/callback` accepts `message` and `data` and derives the actor from the current bearer session. The webhook accepts Telegram-shaped `callback_query` updates and uses the same validation. A callback must match the current group binding, post ID and chat ID. It expires seven days after the original post. The reply exposes an acknowledgement and a separate launch button for the debtor; it does not record payment.
- The mock bot’s `/dashboard` reply includes a group launch button. The fixed mock bot name models the [Telegram Main Mini App link format](https://core.telegram.org/bots/webapps#launching-the-main-mini-app) and is routed only to localhost by the preview.
