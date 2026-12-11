# Hisab AI v3.0

An admin-first expense ledger for groups that organize in Telegram. Record a bill for any friend, track external repayments, choose who fronts the next outing and see where the money went. Friends can activate their profiles later and keep their existing history.

**Local MVP · Node.js 22 · SQLite · Mock Telegram**

## Run locally

Use Node.js 22.13 or later. The app has no npm package dependencies.

```sh
npm run seed
npm start
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) and sign in with mock user ID `1`. The seed creates a synthetic ten-person crew with an empty ledger.

1. Select **Add expense**. Enter a sample bill, choose a payer, and select the friends who shared it.
2. Select **Review split**, check each share, then select **Confirm expense**.
3. Open the bill under **Expenses** and select **Record payment** on a share. Enter a sample partial or full repayment.

![Mobile group overview with outstanding balances, spending totals and recent expenses](docs/screenshots/overview-mobile.png)

*Running local app with synthetic bills and repayments.* [View the desktop overview](docs/screenshots/overview.png).

### Try the mock Telegram workflow

Repayments happen outside the app. Hisab AI records them. Group posts, reminders, and payment links use the local Telegram mock. Payment reminders go only to the group.

1. Open **Group** and save the chat ID `mock:-1001`. Record the group's consent, then save its visibility setting separately.
2. Confirm a sample bill. In **Mock group messages**, select **Open dashboard** on the post to open the bill. The panel updates the original post as payments are recorded.
3. As an activated member who owes a share, select **Report my payment**, then **Open payment form**. The payment enters the ledger when the member submits the form.
4. Run `/dashboard` in the mock bot to open the group overview.

Local checks cover group-post buttons, payment callbacks, and Mini App deep links. Verified live chat binding, Telegram registration, outbound delivery, and Telegram mobile compatibility remain pilot work. See the [pilot checklist](docs/pilot-checklist.md).

## What the app does

| Area | Workflow |
|---|---|
| Groups and activation | Administrators add placeholders, issue expiring invitations and approve claims after verifying the friend. Activation preserves the member ID and ledger. |
| Expenses and repayments | Equal or custom splits use integer cents. Confirm an expense draft, record an external payment, confirm or reject receipt, resolve a dispute, or reverse a confirmation with an audit entry. |
| Telegram | The mock bot accepts explicit commands and private draft confirmation. A durable job projects payment status onto the original mock group message. Admins can retry stale posts with a replacement. |
| Reminders | One consolidated mock group digest per local day, with quiet hours and separate totals for amounts due and amounts awaiting confirmation. Disputed and fully paid obligations are excluded. |
| Payer rotation | Random or attendance-adjusted fair selection, with opt-outs and audited overrides. Actual qualifying bills count at most one turn per payer per outing. |
| Analytics and Wrapped | Date filters, spending by category and venue, attendance, advances, personal shares, outstanding balances and positive awards. Repayments leave group spending unchanged. |

### Mobile settlement detail

![Mobile expense detail with synthetic payment states](docs/screenshots/settlements-mobile.png)

### Spending analytics

![Desktop spending report from synthetic expenses](docs/screenshots/analytics.png)

[View spending analytics at full size](docs/screenshots/analytics.png).

## How it fits together

The local MVP is a Node.js modular monolith with SQLite and application-side reports.

- The Mini App and bot check group access before handling expenses, repayments, rotation, or reports.
- SQLite stores the ledger and queues group-post updates. An in-process worker applies those updates through the mock Telegram transport.
- Optional local AI proposes draft fields for a person to review and confirm.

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

<details>
<summary>Product workflow diagrams</summary>

```mermaid
flowchart TD
    A[Admin creates group] --> B[Add friends]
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
flowchart LR
 A[Create group] --> B[Add friends without accounts]
 B --> C[Choose payer]
 C --> D[Record bill]
 D --> E[Confirm split]
 E --> F[Notify group]
 F --> G[Track repayments]
 G --> H[Reports and next outing]
```

</details>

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

## Other ways to run locally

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

## Optional draft assistance

Manual entry is always available. Set `HISAB_OLLAMA_MODEL` to a model already running on the loopback Ollama endpoint at port 11434. To enable transcription as well, set `HISAB_VOICE=1` and run a whisper-compatible server on loopback port 8080 at `/v1/audio/transcriptions`. AI suggestions fill only the title and amount. Review the payer, participants and split before confirming. Adapter tests use mocked providers.

## Verification

CI runs the JavaScript syntax check and Node test suite.

```sh
npm run check
npm test
```

Run browser checks and screenshot capture locally.

```sh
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

License selection remains pending.
