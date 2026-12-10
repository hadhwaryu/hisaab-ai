# UI specification
Mobile-first Telegram Mini App, accessible contrast, large touch targets, light/dark Telegram theme, no mandatory AI. Five tabs: Home, Expenses, Pay Next, Analytics, Group.
```mermaid
flowchart TD
 H[Home: balances and recent activity] --> E[Expenses: add and review]
 H --> P[Pay Next: attendees and draw]
 H --> A[Analytics: filters and charts]
 H --> G[Group: members and activation]
 E --> D[Expense detail and settlements]
 G --> I[Invite and claim status]
```
## Wireframes (synthetic)
```text
HOME                         GROUP
You owe $45                  Alex       Admin / linked
To collect $180              Sam        Not activated
[Add expense] [Pay next]     Taylor     Linked
Recent activity              [Add member] [Invite]
Dinner $360                  Group reminder settings

ADD EXPENSE                  PAY NEXT
Venue / date / category      Select attending friends
Paid by [any member]         ( ) Random (x) Fair
Amount [420.00]              Previous turns / advances
Participants [select]        [Draw payer]
Split [equal/custom]         [Accept] [Override]
[Review] [Confirm]           Actual bill recorded later

ANALYTICS                    EXPENSE DETAIL
Month | Year | Custom        Total / payer / date
Total / outings / average    Shares and payment states
Category chart               [Report payment]
Payer turns chart            [Confirm receipt] (authorized)
Personal spend / advances    Audit / dispute / correction
```
Admin quick entry defaults last-used group and current date, but requires review of payer, participants and amount. Show pending versus confirmed payments distinctly. Show notification status accurately (group posted, updated, skipped, failed). Group member screen distinguishes unlinked, claim pending, linked, inactive. Reports use SQL-derived values, empty states and timezone-aware date filters. Use synthetic screenshots in README after implementation.
