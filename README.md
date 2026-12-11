# Hisab AI

**Good times. Fair splits. No awkward reminders.**

Keep a shared record of who paid, who still owes, and whose turn it is to front the next bill. An admin can get the whole group started before anyone else activates an account.

[Interactive prototype](prototype/index.html) · [Original diagrams](#original-chatgpt-diagrams) · [Group-first rules](docs/group-first.md)

## See the Mini App

Open the [interactive prototype](prototype/index.html) in a browser to try all five tabs with fictional data.

| Home | Expenses and Telegram post | Pay next |
|:--:|:--:|:--:|
| <img src="docs/screenshots/home.png" width="250" alt="Group outstanding balance, confirmed repayments, and recent activity" /> | <img src="docs/screenshots/expenses.png" width="250" alt="Group post showing payer, confirmed, reported, and unpaid shares" /> | <img src="docs/screenshots/pay-next.png" width="250" alt="Payer rotation with attendee selections and turn counts" /> |

| Analytics | Group |
|:--:|:--:|
| <img src="docs/screenshots/analytics.png" width="250" alt="Total spending and payer history" /> | <img src="docs/screenshots/group.png" width="250" alt="Group roles and activation status" /> |

These screenshots show the standalone design prototype. [Follow a \$450 dinner from split to group digest](docs/examples.md).

## One outing, from payer selection to settlement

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

### How payment status reaches the group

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

A reported payment shows as awaiting confirmation. The group post gets a paid checkmark after the payer or admin confirms receipt. Reminders are consolidated into the group chat.

## Architecture and implementation

The local pilot uses Node.js and SQLite. This checkout includes the local storage foundation and the interactive design prototype. See [the local runtime decision](docs/adr/001-local-runtime.md) and [implementation milestones](docs/implementation.md).

### Original product flow and target architecture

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

## Original ChatGPT diagrams

The complete experience diagram appears above. The diagrams below include earlier design iterations. See the [V3 group-first rules](docs/group-first.md) and [local runtime decision](docs/adr/001-local-runtime.md) for current behavior and architecture.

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

## Explore the design

| Topic | Design reference |
|----|----|
| Product, roles, and permissions | [Product requirements](docs/product.md) · [V3 group-first behavior](docs/group-first.md) |
| Activation, expense sequence, settlement state, rotation, AI, and deployment | [Architecture and flows](docs/architecture.md) |
| Ledger relationships and exact splits | [Data model](docs/data.md) |
| Mini App navigation and wireframes | [UI specification](docs/ui.md) |
| Bot, API, security, and release checks | [API contracts](docs/api.md) · [Security](docs/security.md) · [Acceptance criteria](docs/implementation.md) |

## Private pilot data

Keep real member rosters, payment records, and personalized prototypes outside the tracked repository in a local ignored directory. The public prototype uses synthetic examples only. Never commit private pilot data, Telegram tokens, bank details, or repayment history.
