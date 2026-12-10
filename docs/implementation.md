# Milestones and acceptance
| Milestone | Deliverables | Gate |
|---|---|---|
| 1 Foundation | Monorepo, Docker, migrations, CI, synthetic seeds | Clean setup and tests |
| 2 Identity | Admin placeholders, claims, roles, group binding | Admin-only group works; secure activation preserves history |
| 3 Ledger | Events, drafts, splits, settlements, audit | Exact cents, concurrency and idempotency tests |
| 4 Rotation | Random and fair selection, attendance, override | Only eligible members; actual payer history |
| 5 Telegram | Bot, Mini App auth, durable jobs | Mocked notifications; no private payment reminders to anyone |
| 6 UI/reporting | Five tabs, charts, recap | Mobile E2E and SQL reconciliation |
| 7 Optional AI | Text adapter, voice adapter, validation | Manual fallback; no writes without confirmation |
| 8 Release | Security, backups, docs, synthetic screenshots | Owner-approved private pilot |
## Required tests
- Admin creates ten placeholders; records bill paid by unlinked member; all shares visible to admin.
- Claim token expires, cannot be reused, wrong identity cannot claim without approval; linking retains same member ID and history.
- $420 eight-way split; $100 three-way rounding; custom split mismatch rejected; payer excluded case; zero/negative rejected.
- Duplicate confirmation and Telegram update produce one expense; concurrent repayments cannot overpay.
- Reported payment not counted as confirmed; partial payments, rejection, dispute, audited admin attestation and reversal.
- Cross-group reads/writes denied; forged Telegram initData and webhook rejected.
- Random selection excludes absent members; fair selection uses attendance and tie-break; reroll does not count as payment; multiple bills same event count one qualifying turn.
- Restart worker with pending jobs; retry transient failure; no private payment reminders to anyone; no reminders after confirmation/dispute; group visibility consent withdrawal respected.
- Analytics reconcile expenses, shares, advances and repayments; repayments not double-counted; timezone boundaries.
- AI malformed output, unknown name, ambiguous amount, prompt injection and outage all fail safely or fall back to manual.
- Mobile E2E: admin creates group, records expense, reports and confirms repayment, views rotation and reports; activated friend sees existing history.
## Release evidence
Record commands, test counts, failures, screenshots and known limitations. No fabricated results. Target expense entry under 30 seconds measured in pilot, not a preverified claim. Owner supplies bot token, HTTPS hosting, payment preferences and group chat consent at deployment. License and public release require approval.

## v3 additional release gates
- Group-only reminder routing for linked and unlinked users; no private payment reminder calls.
- Admin direct confirmation with audit; member cannot modify another debtor or confirm unrelated receivable.
- Original message refresh on report, confirmation, rejection, reversal and correction; stale edit cannot overwrite newer revision.
- Deleted message, rate limit, ambiguous send timeout and worker restart handled without ledger corruption.
- Consolidated digest separates reported amounts; no named publication without consent; no empty digest.
- Group Mini App deep link works on Telegram mobile; validate real behavior during approved pilot.
