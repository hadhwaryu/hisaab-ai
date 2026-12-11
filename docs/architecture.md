# Architecture and flows

## Local MVP runtime

The running app uses SQLite and mock Telegram delivery. Optional local AI proposes fields for human confirmation. The deployment section describes the target architecture.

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

## Identity and activation
```mermaid
flowchart TD
 A[Admin creates placeholder] --> B[Issue expiring claim token]
 B --> C{Friend starts bot?}
 C -->|No| D[Admin continues managing]
 C -->|Yes| E[Validate token and Telegram identity]
 E --> F[Admin approves claim]
 F --> G[Bind existing member ID atomically]
 G --> H[History retained and member actions enabled]
```
## Expense sequence
```mermaid
sequenceDiagram
 actor Admin
 participant Bot
 participant API
 participant DB
 participant Worker
 Admin->>Bot: Record bill for any member
 Bot->>API: Create draft
 API->>DB: Validate membership and splits
 API-->>Admin: Preview
 Admin->>API: Confirm with idempotency key
 API->>DB: Commit expense, shares and outbox atomically
 Worker->>DB: Claim notification jobs
 Worker-->>Bot: Post group summary
```
## Settlement state
```mermaid
stateDiagram-v2
 [*] --> Outstanding
 Outstanding --> Reported: Debtor or admin reports payment
 Reported --> Confirmed: Creditor or authorized admin attests
 Reported --> Outstanding: Rejected
 Outstanding --> Disputed
 Reported --> Disputed
 Disputed --> Outstanding: Resolved
 Confirmed --> [*]
```
Partial repayments are individual settlement records; obligation stays open until confirmed amounts cover it. Reversals are audited compensating records.
## Reminder routing
```mermaid
flowchart TD
 A[Due job] --> B{Unpaid undisputed balance?}
 B -->|No| C[Cancel job]
 B -->|Yes| D[Aggregate group obligations]
 D --> E[Post one group reminder]
 E --> G[Record delivery result]
```
## Rotation
```mermaid
flowchart TD
 A[Select attendees] --> B[Exclude unavailable members]
 B --> C{Mode}
 C -->|Random| D[Uniform random]
 C -->|Fair| E[Lowest turns per attended event]
 E --> F[Longest since qualifying payment]
 F --> D
 D --> G[Suggest payer]
 G --> H{Accept or override}
 H --> I[Record actual payer on confirmed expense]
```
## AI boundary
```mermaid
flowchart LR
 A[Text or voice] --> B[Optional transcription]
 B --> C[Small LLM structured draft]
 C --> D[Schema and membership validation]
 D --> E[User confirmation]
 E --> F[Deterministic ledger]
```
Fallback manual form always available. Provider interface, timeouts, bounded inputs, no direct database access. Benchmark small quantized models before hosting. Use template-based reports first.
## Deployment
```mermaid
flowchart LR
 U[Telegram clients] --> H[Public HTTPS endpoint]
 H --> A[API and static Mini App]
 A --> P[(Postgres)]
 W[Worker process] --> P
 W --> T[Telegram API]
 A -. optional .-> L[Private AI endpoint]
```
One small host or managed services; no fixed vendor. Worker uses database jobs with leases, retries, backoff and deduplication. Telegram send failures may be ambiguous; record attempts and avoid unlimited retries. Target basic hosting $5–20/month estimate excluding dedicated AI; verify actual prices before deployment.
