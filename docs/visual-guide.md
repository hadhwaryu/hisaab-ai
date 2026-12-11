# Visual guide
## Group-first interaction
```mermaid
flowchart TD
 A[Admin or activated friend] --> B[Expense draft]
 B --> C[Review participants and cents]
 C --> D[Confirm ledger transaction]
 D --> E[Group post with checkmarks]
 E --> F[Member reports payment]
 E --> G[Admin records offline payment]
 F --> H[Creditor or admin confirms]
 G --> I[Refresh original post]
 H --> I
 I --> J[Dashboard and analytics]
```
## Reminder lifecycle
```mermaid
flowchart TD
 A[Scheduled job] --> B[Read current obligations]
 B --> C{Actionable outstanding?}
 C -->|No| D[Skip]
 C -->|Yes| E{Consent and quiet hours OK?}
 E -->|No| F[Aggregate or defer]
 E -->|Yes| G[One group digest]
 G --> H[Record delivery result]
```
## Payer rotation
```mermaid
flowchart TD
 A[Select attendees] --> B[Exclude opted-out members]
 B --> C{Random or fair?}
 C -->|Random| D[Uniform draw]
 C -->|Fair| E[Rank by turns relative to attendance]
 E --> F[Longest since paying then random tie break]
 D --> G[Suggested payer]
 F --> G
 G --> H[Record actual confirmed bill]
 H --> I[Update history once per qualifying event and payer]
```
## UI reference
| Screen | Main interaction | Empty state |
|---|---|---|
| Home | Outstanding and recent bills | Add first expense |
| Expenses | Review split, report or confirm repayment | No expenses yet |
| Pay next | Select attendees and draw | Select eligible friends |
| Analytics | Spending, advances and turns | No recorded spending |
| Group | Member activation and reminder preview | Invite friends |

### Preview the design prototype

In a local checkout, open `prototype/index.html` directly in your browser. The standalone preview uses fictional data and runs without the app server. On macOS, run `open prototype/index.html` from the repository root.

For the working local app, follow the [README setup](../README.md#run-locally).

## Diagrams from the original ChatGPT design

These diagrams document the evolution of the design. For current payment notification rules, use [V3 group-first behavior](group-first.md). For the local stack, see [the runtime decision](adr/001-local-runtime.md).

### Complete Hisab AI experience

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

## Additional diagrams from the README

These preserved versions document earlier design decisions. See the [local MVP runtime](architecture.md#local-mvp-runtime) for the running system.

### Group outing and optional activation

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

### Outing at a glance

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

### Group payment projection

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

### Target production architecture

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
