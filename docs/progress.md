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

## Local verification

| Milestone | Delivered and checked |
|---|---|
| 1 · Foundation | Versioned SQLite schema, loopback server, synthetic seed, Docker and CI configuration. Compose configuration validated. Docker daemon unavailable for build and startup. |
| 2 · Identity | Single-use claim, admin approval, preserved member IDs and group isolation. Verified the isolated pilot database contains all ten original members, the original administrator and zero financial rows. |
| 3 · Ledger | Exact equal and custom splits, payer exclusion, idempotent confirmation, report and receipt transitions, disputes, audited reversal and void/replacement. HTTP test rejects a second simultaneous full payment. |
| 4 · Rotation | Random draw, fair attendance-adjusted ranking, exclusions, actual qualifying turn history and audited overrides. |
| 5 · Telegram | Mock bot, signed Mini App identity checks and webhook secret verification. Verified original message edits, persistent retry after restarting SQLite, stale repost, quiet hours, consent and consolidated group-only reminders. |
| 6 · UI and reports | Five responsive screens, charts, attendance, Wrapped and browser coverage of admin and activation workflows using a synthetic ledger. |
| 7 · Optional AI | Local draft-only text and voice adapters. Tested structured proposal validation and outage handling with a mocked provider. Real model and transcription services were unavailable. |
| 8 · Release evidence | Local commits, isolated pilot seed, SQLite backup opened from a separate path, and synthetic screenshots. Live Telegram and deployment await owner approval. |

### Commands

- `npm run check` parses every JavaScript module. The JavaScript implementation has no TypeScript build.
- `npm test` runs 13 unit, persistence, HTTP integration and security-focused tests.
- `npm run screenshots` runs the 390 px Chromium workflow and captures the overview, settlement and analytics examples. The workflow covers group creation, placeholder creation, invitation redemption, expense review and confirmation, payment report and confirmation, rotation, reports, and viewing existing history after activation.
- `docker compose config --quiet` validates the Compose configuration.
- `npm run seed`, `npm run backup -- data/verification-backup.db` and an independent open of the backup verified local database setup and recovery.

Tests that open a loopback socket required sandbox approval on this host. The worker uses a local mock. Live routing and real-client verification remain in the [pilot checklist](pilot-checklist.md).

### Mock Telegram interaction follow-up

The mobile Chromium test clicks a group post’s URL button, resolves a debtor callback, opens the payment form, submits a report, verifies the original post refresh, and opens the group from the bot dashboard link. The HTTP tests verify webhook secret enforcement, duplicate callback delivery and signed launch parameters. Unit tests cover forged chat and message IDs, callback expiry, unrelated actors and repeated payment attempts.
