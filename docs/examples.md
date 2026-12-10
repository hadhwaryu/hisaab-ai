# Synthetic examples and acceptance scenarios
All names here are fictional. Real roster is separate.

| Scenario | Expected outcome |
|---|---|
| Alex records $450 for 10 including payer | $45 each, $405 recoverable |
| Sam fronts $420 for eight including Sam, not activated | $52.50 each, $367.50 recoverable |
| $100 divided by three | $33.34, $33.33, $33.33 in stable order |
| $60 bill paid by Alex but consumed by Sam and Taylor | $30 each; Alex receivable $60 |
| Sam reports $45 sent | Clock, not green check; $45 pending verification |
| Alex confirms $20 of $45 | $25 remaining; partial status |
| Admin confirms remaining $25 | Green check, no further reminder |
| Duplicate webhook or repeated confirm | No duplicate ledger entry |
| Unlinked member activates later | Same member ID and historical obligations |
| All ten have zero turns | Uniform random among attending eligible members |
| One event has two qualifying bills by same payer | One turn; both advances recorded |
| $450 expense and $405 repayments | Group spend remains $450 |

## Example group post
```text
🍽️ Saturday dinner · $450.00
Fronted by Alex · 10 attendees · $45 each
💳 Alex — original payer
✅ Sam — $45 confirmed
🕒 Taylor — $45 sent, awaiting confirmation
○ Jordan — $45 yet to pay
... six more participants
Collected $45 / $405 · outstanding $360
[Open dashboard] [Report my payment]
```
## Example group digest
```text
Weekend Crew — outstanding settlements
Dinner: Jordan → Alex $45; Morgan → Alex $45
Drinks: Casey → Sam $30
Yet to send: $120
Awaiting confirmation: Taylor → Alex $45
```
## Natural language examples
- Admin: Yesterday Sam paid 420 at dinner; everyone except Jordan and Morgan. Equal split. (Preview eight participants.)
- Member: I paid 90 for pizza with Alex and Taylor. (Preview three participants.)
- Ambiguous: Paid 50 with Sam. (Ask whether payer included, currency if unknown, and which Sam if ambiguous.)
- Query: Who is next if Taylor is absent? (Run deterministic rotation, no financial mutation.)
- Query: How much did we spend this month? (SQL result, no LLM arithmetic.)

## Pilot walkthrough
Admin creates group and ten placeholders; binds test chat; records first bill; verifies post; confirms an offline member repayment; activated friend claims existing profile, reports payment and creates own expense; payer confirms; verify original post refresh, reminder digest, analytics and rotation. Use mocked Telegram until explicit live approval.
