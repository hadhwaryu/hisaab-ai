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

Use the standalone HTML prototypes for visual reference. Production must enforce server-side permissions and durable storage.
