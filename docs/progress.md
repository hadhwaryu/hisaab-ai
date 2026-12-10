# Implementation progress

The milestone order and acceptance criteria are in [implementation.md](implementation.md).

1. Foundation — open a versioned durable store, isolate private storage and boot locally.
2. Identity — preserve placeholder identity through administrator-approved activation.
3. Ledger — reconcile integer cents across draft, split, payment and audited correction.
4. Rotation — select only eligible attendees and count actual payer history.
5. Telegram — verify inbound identity and project committed ledger state with a persistent mock worker.
6. UI and reports — exercise entry, settlement, rotation and reports on mobile and desktop.
7. Optional AI — accept bounded draft proposals with a manual fallback.
8. Release evidence — run local checks, verify pilot seeding and capture synthetic screenshots.
