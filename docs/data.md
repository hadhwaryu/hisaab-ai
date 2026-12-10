# Data and ledger
```mermaid
erDiagram
 USERS ||--o{ MEMBERS : links
 GROUPS ||--o{ MEMBERS : contains
 GROUPS ||--o{ EVENTS : hosts
 EVENTS ||--o{ ATTENDEES : includes
 MEMBERS ||--o{ ATTENDEES : attends
 EVENTS ||--o{ EXPENSES : contains
 MEMBERS ||--o{ EXPENSES : fronts
 EXPENSES ||--o{ SHARES : allocates
 MEMBERS ||--o{ SHARES : owes
 SHARES ||--o{ SETTLEMENTS : repays
 EVENTS ||--o{ SELECTIONS : rotates
 MEMBERS ||--o{ SELECTIONS : selected
 GROUPS ||--o{ INVITES : issues
 GROUPS ||--o{ AUDIT : records
 GROUPS ||--o{ JOBS : schedules
```
## Tables
All IDs UUID; timestamps UTC; group timezone for reports. users: unique Telegram numeric ID. groups: name, currency, timezone, visibility, reminder policy. members: group_id, nullable user_id, display_name, role, active, notification consent; unique linked user per group. events: group_id, title, date, venue, status. attendees: unique event/member. expenses: event_id, payer_member_id, amount_cents, currency, category, status, revision, created_by. shares: expense_id, member_id, amount_cents, unique expense/member. settlements: share_id, amount_cents, state, reported_by, confirmed_by, attestation, timestamps, reversal reference. selections: event_id, candidate snapshot, mode, chosen member, override reason. invites: member_id, token hash, expiry, used_at. audit: actor, action, entity, before/after metadata. jobs: type, payload reference, due_at, lease, attempts, dedupe key, state. Idempotency keys scoped to actor and operation. Composite group constraints prevent cross-group references.
## Invariants
Positive integer cents; one currency per group in MVP; shares sum exactly to total. Equal split uses quotient and remainder allocated in stable member-ID order. Custom amounts must sum exactly. Payer may be excluded from consumption; payer share is not a receivable. Confirmed repayment cannot exceed remaining obligation; enforce transaction locking. Net balance = advances minus allocated spend plus confirmed outgoing repayments minus confirmed incoming repayments. Group net sums to zero. Example $420 / 8 = $52.50; payer included, recoverable $367.50. $100 / 3 = $33.34 + $33.33 + $33.33. Never silently mutate settled expenses: void/reverse and replace with audit trail, requiring reconciliation when repayments exist. Debt simplification is a later opt-in proposal, not automatic reassignment.
