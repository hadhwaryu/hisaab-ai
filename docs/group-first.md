# Group-first behavior — authoritative v3 decisions
This document supersedes any conflicting earlier wording. Telegram chat is a shared projection; PostgreSQL is authoritative. Mini App is the management interface. No private payment reminders, even for activated members. Private replies to commands and onboarding are allowed.

## Permissions
| Action | Admin | Activated member | Unlinked member |
|---|---|---|---|
| Record expense for anyone | Yes | No (self as payer only) | No |
| Confirm own expense draft | Yes | Yes | No |
| Report own repayment | Yes | Yes | No |
| Confirm receipt | Any, audited | Own receivables only | No |
| Edit expense or reverse confirmation | Yes, audited | No | No |
| Read group post | If in chat | If in chat | If in chat |
| Mini App access | Yes | Yes | No |

## Group message projection
Persist chat_id, message_id, expense_id, revision and delivery state. On ledger mutation enqueue a coalesced refresh in the same transaction. Worker reads latest committed state, serializes edits per message, retries rate limits and transient failures. If deleted or permanently uneditable, mark stale and allow admin to repost; do not endlessly retry. Telegram delivery is at-least-once/best effort, not exactly-once; ambiguous send timeout may duplicate a post. Ledger is never rolled back for notification failure. Group binding is explicit and verified by admin; bot privacy mode remains on. Use a supported Mini App deep link or URL button in group, not a private-chat-only web_app button. Validate initData and callback actor server-side. Never assume a bot can read ambient chat or tag unlinked people.

```mermaid
sequenceDiagram
 actor A as Admin
 participant API
 participant DB
 participant W as Worker
 participant TG as Telegram group
 A->>API: Confirm repayment
 API->>DB: Atomic settlement + audit + refresh job
 API-->>A: Updated balance
 W->>DB: Read latest revision
 W->>TG: Edit original bot message
 TG-->>W: Delivery result
 W->>DB: Record projection state
```

## Status rules
Original payer is labelled payer, not a repayment. Unpaid = remaining confirmed balance > 0 and no pending report; sent = pending reported amount; paid checkmark only when fully confirmed. Partial confirmed payments show remaining amount. Disputed amounts excluded from reminders. Admin may directly record confirmed repayment, with explicit receipt attestation and audit. Member may report own payment; creditor or admin confirms. Reject returns to unpaid. Reversal reopens balance and refreshes group post. No payment gateway.

```mermaid
flowchart TD
 A[External payment] --> B{Who records it?}
 B -->|Admin with attestation| C[Confirmed settlement]
 B -->|Activated debtor| D[Reported settlement]
 D --> E{Creditor or admin verifies}
 E -->|Yes| C
 E -->|Reject| F[Outstanding]
 C --> G{Remaining cents zero?}
 G -->|Yes| H[Paid checkmark]
 G -->|No| I[Partial balance]
 H --> J[Refresh group message]
 I --> J
 F --> J
```

## Reminder policy
One consolidated group digest per due window, 24 hours, day 3, then weekly from day 7; default quiet hours 10pm–8am group local time. Group consent required for named amounts. If absent use aggregate-only or pause publication. Exclude pending reported amounts from pay-now totals; show separate awaiting-confirmation section. Recheck ledger immediately before send. No reminder when nothing actionable remains. Admin Remind Now respects dedupe and quiet hours unless explicit override. Completion is a final edit to original message by default, not extra chat spam.

```mermaid
flowchart TD
 A[Scheduler or Remind Now] --> B[Load latest group balances]
 B --> C[Exclude confirmed and disputed amounts]
 C --> D[Separate reported from unpaid]
 D --> E{Any actionable items?}
 E -->|No| F[Skip]
 E -->|Yes| G{Visibility consent and quiet hours?}
 G -->|No| H[Defer or aggregate]
 G -->|Yes| I[One group digest]
```
