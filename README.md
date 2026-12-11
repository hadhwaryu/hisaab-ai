# Hisab AI v3.0

An admin-first expense ledger for groups that organize in Telegram. Record a bill for any friend, track external repayments, choose who fronts the next outing and see where the money went. Friends can activate their profiles later and keep their existing history.

**Local MVP · Node.js 22 · SQLite · Mock Telegram**

![Hisab AI group overview backed by a synthetic SQLite ledger](docs/screenshots/overview.png)

## Run locally

Use Node.js 22.13 or later. The app has no npm package dependencies.

```sh
npm run seed
npm start
```

Open [localhost:3000](http://127.0.0.1:3000) and sign in with mock user ID `1`. The seed creates a synthetic ten-person crew without any financial activity. To try the group-message workflow, open **Group**, save the mock chat ID `mock:-1001`, then save the visibility setting after recording the group's consent. Add an expense, review the split, and record a partial or full payment. The **Mock group messages** panel shows updates to the original post. Use **Open dashboard** on the post to open the bill. An activated member who owes a share can use **Report my payment** and then **Open payment form**. The payment enters the ledger when the member submits the form. The mock bot command `/dashboard` includes a link to the group overview.

### Private pilot

With the owner-supplied kit extracted into the workspace, seed and run the pilot in its own ignored database.

```sh
HISAB_DB=data/pilot.db npm run seed -- private/roster.json
HISAB_DB=data/pilot.db npm start
```

Mock user `1` is the pilot administrator. Keep this mode on a trusted local machine. A mock user ID represents a test identity and requires no Telegram credentials.

### Docker

```sh
docker compose up --build -d
docker compose exec hisab npm run seed
```

The Compose file publishes to loopback and persists the SQLite store in a named volume. Compose configuration validation passed. A container build requires a running Docker daemon and was not verified in this workspace.

## What the app does

| Area | Workflow |
|---|---|
| Groups and activation | Administrators add placeholders, issue expiring invitations and approve claims after verifying the friend. Activation preserves the member ID and ledger. |
| Expenses and repayments | Equal or custom splits use integer cents. Confirm an expense draft, record an external payment, confirm or reject receipt, resolve a dispute, or reverse a confirmation with an audit entry. |
| Telegram | The mock bot accepts explicit commands and private draft confirmation. A durable job projects payment status onto the original mock group message. Admins can retry stale posts with a replacement. |
| Reminders | One consolidated mock group digest per local day, with quiet hours and separate totals for amounts due and amounts awaiting confirmation. Disputed and fully paid obligations are excluded. |
| Payer rotation | Random or attendance-adjusted fair selection, with opt-outs and audited overrides. Actual qualifying bills count at most one turn per payer per outing. |
| Analytics and Wrapped | Date filters, spending by category and venue, attendance, advances, personal shares, outstanding balances and positive awards. Repayments leave group spending unchanged. |

| Mobile settlement detail | Spending analytics |
|---|---|
| ![Mobile expense detail with synthetic payment states](docs/screenshots/settlements-mobile.png) | ![Desktop spending report from synthetic expenses](docs/screenshots/analytics.png) |

## How it fits together

```mermaid
flowchart TD
    A[Admin creates group] --> B[Add all ten friends]
    B --> C[Plan outing]
    C --> D[Select attending friends]
    D --> E[Pick next payer]
    E --> F[Record expense]
    F --> G[Confirm split]
    G --> H[Telegram group summary]
    H --> I[Track repayments]
    I --> J{Everyone paid?}
    J -->|No| K[Group reminder]
    K --> I
    J -->|Yes| L[Expense settled]
    L --> M[Analytics and fun reports]
    M --> C
    B --> N[Optional friend activation]
    N --> O[Personal dashboard]
    O --> F
    O --> I
```

```mermaid
flowchart TD
 UI[Responsive Mini App] --> HTTP[Node HTTP and session verification]
 BOT[Mock bot and verified webhook] --> AUTH[Group identity and authorization]
 HTTP --> AUTH
 AUTH --> LEDGER[Drafts, splits and settlements]
 AUTH --> REPORTS[Rotation and reporting]
 LEDGER --> DB[(SQLite ledger and outbox)]
 REPORTS --> DB
 DB --> WORKER[In-process delivery worker]
 WORKER --> MOCK[Mock Telegram group messages]
 HTTP -. optional proposal .-> AI[Local Ollama and speech adapter]
```

```mermaid
flowchart LR
 A[Create group] --> B[Add friends without accounts]
 B --> C[Choose payer]
 C --> D[Record bill]
 D --> E[Confirm split]
 E --> F[Notify group]
 F --> G[Track repayments]
 G --> H[Reports and next outing]
```

<details>
<summary>Original production architecture from the engineering kit</summary>

```mermaid
flowchart LR
 A[Admin or activated friend] --> B[Confirm expense]
 B --> C[(Ledger)]
 C --> D[Group post with checkmarks]
 C --> E[Mini App]
 E --> F[Report or confirm payment]
 F --> C
 C --> G[Consolidated group reminders]
```

```mermaid
flowchart TD
 T[Telegram bot] --> API[FastAPI modular monolith]
 M[React Mini App] --> API
 API --> E[Expense and settlement engine]
 API --> R[Rotation and analytics]
 API -. optional .-> AI[Small model adapter]
 E --> DB[(PostgreSQL)]
 R --> DB
 DB --> W[Durable job worker]
 W --> T
```

</details>

## Optional draft assistance

Manual entry is always available. Set `HISAB_OLLAMA_MODEL` to a model already running on the loopback Ollama endpoint at port 11434. To enable transcription as well, set `HISAB_VOICE=1` and run a whisper-compatible server on loopback port 8080 at `/v1/audio/transcriptions`. AI suggestions fill only the title and amount. Review the payer, participants and split before confirming. Adapter tests use mocked providers.

## Verification

```sh
npm run check
npm test
npm run test:e2e
npm run screenshots
```

The browser checks use an isolated Chromium profile. Set `CHROME_BIN` if Chrome or Chromium is installed at a different path. Screenshot generation runs against its own in-memory synthetic database. See the [verification record](docs/progress.md) for coverage and remaining pilot checks.

## Engineering notes

- [Product scope](docs/product.md) and [authoritative group-first behavior](docs/group-first.md)
- [Architecture flows](docs/architecture.md), [data model](docs/data.md) and [local-runtime decision](docs/adr/001-local-runtime.md)
- [Implemented local API](docs/local-api.md) and [original API contract](docs/api.md)
- [UI specification](docs/ui.md), [visual guide](docs/visual-guide.md), [synthetic scenarios](docs/examples.md) and [standalone design prototype](prototype/index.html)
- [Security and operations](docs/security.md), [pilot checklist](docs/pilot-checklist.md), [milestone gates](docs/implementation.md) and [mock delivery decision](docs/adr/002-mock-transport.md)

The local MVP uses SQLite and application-side reports. The Telegram transport is a mock. Group-post buttons, payment callbacks and Mini App deep links are verified locally. Actual Telegram registration, outbound delivery and Telegram mobile compatibility remain pilot checks. License selection remains pending.
