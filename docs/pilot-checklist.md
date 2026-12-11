# Pilot checklist

- Obtain owner approval for live traffic, hosting and group chat visibility before preparing a live pilot.
- Implement and independently review verified live chat binding and outbound Telegram delivery. Register the Main Mini App, replace the mock bot URL, and verify the existing launch and callback flows in Telegram mobile. Exercise private onboarding and group privacy mode.
- Configure HTTPS, a webhook secret and bot token under managed secret storage. Disable the loopback mock identity endpoint. Bind the service behind a trusted network boundary.
- Review authorization, capacity, storage encryption, rate limits, session lifecycle and backup retention against the intended hosting environment.
- Verify group-only reminder routing, consent changes, quiet hours and the behavior when a group message is deleted.
- Take a SQLite backup with `HISAB_DB=data/pilot.db npm run backup -- data/pilot-backup.db`. Store the copy in an encrypted location and verify a restore into a separate path. Point `HISAB_DB` at the restored copy before inspecting it locally.
- Record the deployed revision. If rollout fails, pause outbound delivery first. Preserve the ledger, transaction history and any backup before selecting an application rollback.
- Keep `private/`, SQLite databases and actual financial information outside Git. Use synthetic data for any shareable visual evidence.
