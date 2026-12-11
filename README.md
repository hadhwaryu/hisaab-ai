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

## Design reference

<details>
<summary>Standalone prototype and synthetic screenshots</summary>

Open the [interactive prototype](prototype/index.html) in a browser to try all five tabs with fictional data.

| Home | Expenses and Telegram post | Pay next |
|:--:|:--:|:--:|
| <img src="docs/screenshots/home.png" width="250" alt="Group outstanding balance, confirmed repayments, and recent activity" /> | <img src="docs/screenshots/expenses.png" width="250" alt="Group post showing payer, confirmed, reported, and unpaid shares" /> | <img src="docs/screenshots/pay-next.png" width="250" alt="Payer rotation with attendee selections and turn counts" /> |

| Analytics | Group |
|:--:|:--:|
| <img src="docs/screenshots/prototype-analytics.png" width="250" alt="Total spending and payer history" /> | <img src="docs/screenshots/group.png" width="250" alt="Group roles and activation status" /> |

These screenshots show the standalone design prototype. [Follow a \$450 dinner from split to group digest](docs/examples.md).

</details>

<details>
<summary>Earlier design diagrams</summary>

### Product lifecycle

```mermaid
flowchart TD
    A[Create friend group] --> B[Add friends]
    B --> C[Plan outing]
    C --> D[Random or fair payer selection]
    D --> E[Record expense]
    E --> F[Review split]
    F --> G[Post to Telegram group]
    G --> H[Track payments]
    H --> I{All settled?}
    I -->|No| J[Consolidated reminders]
    J --> H
    I -->|Yes| K[Close expense]
    K --> L[Analytics and monthly Wrapped]
    L --> C
```

### Admin and friend interaction

```mermaid
flowchart LR
    A[Admin] --> D[Hisab AI]
    B[Activated friend] --> D
    C[Non-activated friend] --> E[Telegram group]
    D --> E
    D --> F[Mini App]
    F --> G[(Expense ledger)]
    G --> D
```

### Live payment status updates

```mermaid
sequenceDiagram
    actor Friend
    actor Admin
    participant MiniApp
    participant Backend
    participant Database
    participant Telegram
    Friend->>MiniApp: Mark payment sent
    MiniApp->>Backend: Report repayment
    Backend->>Database: Save reported status
    Backend->>Telegram: Update group message
    Admin->>MiniApp: Confirm receipt
    MiniApp->>Backend: Confirm payment
    Backend->>Database: Update ledger
    Backend->>Telegram: Display green checkmark
```

### Lightweight AI processing

```mermaid
flowchart TD
    A[Voice or text input] --> B[Optional speech recognition]
    B --> C[Small language model]
    C --> D[Structured expense draft]
    D --> E[Validate members and amount]
    E --> F{Valid?}
    F -->|No| G[Ask for clarification]
    G --> D
    F -->|Yes| H[User confirms]
    H --> I[Deterministic expense engine]
    I --> J[(PostgreSQL)]
    K[Manual form] --> E
```

### Complete payment lifecycle

```mermaid
flowchart TD
    A[Expense recorded] --> B[Bot posts group summary]
    B --> C[Friends pay via Zelle Venmo or cash]
    C --> D{Friend activated bot?}
    D -->|Yes| E[Mark own payment as sent]
    D -->|No| F[Admin records payment]
    E --> G[Admin or payer confirms]
    F --> H[Payment confirmed]
    G --> H
    H --> I[Update original Telegram message]
    I --> J[Update Mini App dashboard]
    J --> K{Everyone paid?}
    K -->|Yes| L[Close expense]
    K -->|No| M[Scheduled group reminder]
    M --> C
```

### Expense entry methods

```mermaid
flowchart TD
    A[Admin or activated friend] --> B{Input method}
    B --> C[Text message]
    B --> D[Voice message]
    B --> E[Mini App form]
    C --> F[Extract expense details]
    D --> F
    E --> G[Validate expense]
    F --> G
    G --> H[Preview and confirm]
    H --> I[Save expense]
    I --> J[Publish group message]
    I --> K[Update balances]
    I --> L[Update payer rotation]
    I --> M[Update analytics]
```

### Simplified architecture

```mermaid
flowchart TD
    A[Telegram Group] <--> B[Hisab Bot]
    C[Admin Mini App] <--> D[FastAPI]
    E[Member Mini App] <--> D
    B <--> D
    D --> F[Permission Engine]
    F --> G[Expense and Settlement Engine]
    F --> H[Payer Rotation Engine]
    F --> I[Analytics Engine]
    G --> J[(PostgreSQL)]
    H --> J
    I --> J
    J --> K[Reminder Scheduler]
    K --> B
    D -. Optional .-> L[Lightweight AI]
```

### Optional friend activation

Earlier design. [V3 routes payment reminders through the group chat](docs/group-first.md#reminder-policy).

```mermaid
flowchart TD
    A[Admin creates group] --> B[Admin adds all ten friends]
    B --> C[Start recording expenses immediately]
    C --> D[Track balances and payer history]
    B --> E[Share individual invitation]
    E --> F{Friend activates bot?}
    F -->|Not yet| G[Admin manages member]
    F -->|Yes| H[Securely link Telegram identity]
    H --> I[Unlock personal dashboard]
    H --> J[Enable private notifications]
    G --> D
    I --> D
```

### Original system architecture

```mermaid
flowchart TD
    A[Group admin] --> T[Telegram Bot]
    B[Activated friends] --> T
    B --> M[Telegram Mini App]
    A --> M
    T --> API[FastAPI Backend]
    M --> API
    API --> G[Group and Identity Engine]
    API --> E[Expense Engine]
    API --> S[Settlement Engine]
    API --> R[Payer Rotation Engine]
    API --> N[Analytics Engine]
    API -. Optional .-> AI[Lightweight AI]
    G --> DB[(PostgreSQL)]
    E --> DB
    S --> DB
    R --> DB
    N --> DB
    DB --> W[Background Worker]
    W --> T
```

### Original notification routing

Earlier design. [V3 routes payment reminders through the group chat](docs/group-first.md#reminder-policy).

```mermaid
flowchart TD
    A[Expense confirmed] --> B[Calculate individual shares]
    B --> C[Create payment obligations]
    C --> D{Member activated?}
    D -->|Yes| E{Notifications enabled?}
    E -->|Yes| F[Private Telegram notification]
    E -->|No| G[Dashboard only]
    D -->|No| H[Admin-managed obligation]
    H --> I[Admin digest or copyable reminder]
    C --> J[Optional group summary]
    F --> K[Payment tracking]
    G --> K
    I --> K
    J --> K
    K --> L{Payment confirmed?}
    L -->|Yes| M[Close obligation]
    L -->|No| N[Reminder schedule]
    N --> D
```

### Friend activation lifecycle

```mermaid
stateDiagram-v2
    [*] --> AdminManaged
    AdminManaged --> InvitationIssued
    InvitationIssued --> ClaimPending: Friend starts bot
    ClaimPending --> Activated: Admin approves
    ClaimPending --> AdminManaged: Claim rejected
    InvitationIssued --> AdminManaged: Invitation expires
    Activated --> NotificationsMuted: Opt out
    NotificationsMuted --> Activated: Opt in
```

### Original outing workflow

```mermaid
flowchart TD
    A[Friends create or join group] --> B[Plan an outing]
    B --> C[Select attendees]
    C --> D[Choose next payer]
    D --> E[Enjoy the outing]
    E --> F[Record expense]
    F --> G[Review and confirm split]
    G --> H[Send payment requests]
    H --> I[Track settlements]
    I --> J{Everyone paid?}
    J -->|No| K[Automated reminders]
    K --> I
    J -->|Yes| L[Close expense]
    L --> M[Update analytics and payer history]
    M --> B
```

</details>

| Topic | Design reference |
|----|----|
| Product, roles, and permissions | [Product requirements](docs/product.md) · [V3 group-first behavior](docs/group-first.md) |
| Activation, expense sequence, settlement state, rotation, AI, and deployment | [Architecture and flows](docs/architecture.md) |
| Ledger relationships and exact splits | [Data model](docs/data.md) |
| Mini App navigation and wireframes | [UI specification](docs/ui.md) |
| Bot, API, security, and release checks | [API contracts](docs/api.md) · [Security](docs/security.md) · [Acceptance criteria](docs/implementation.md) |

## Engineering notes

- [Product scope](docs/product.md) and [authoritative group-first behavior](docs/group-first.md)
- [Architecture flows](docs/architecture.md), [data model](docs/data.md) and [local-runtime decision](docs/adr/001-local-runtime.md)
- [Implemented local API](docs/local-api.md) and [original API contract](docs/api.md)
- [UI specification](docs/ui.md), [visual guide](docs/visual-guide.md), [synthetic scenarios](docs/examples.md) and [standalone design prototype](prototype/index.html)
- [Security and operations](docs/security.md), [pilot checklist](docs/pilot-checklist.md), [milestone gates](docs/implementation.md) and [mock delivery decision](docs/adr/002-mock-transport.md)

Keep real member rosters, payment records, and personalized prototypes outside the tracked repository in a local ignored directory. The public prototype uses synthetic examples only. Never commit private pilot data, Telegram tokens, bank details, or repayment history.

License selection remains pending.
