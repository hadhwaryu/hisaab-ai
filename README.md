# Hisab AI v3.0

An admin-first expense ledger for groups that organize in Telegram. Record a bill for any friend, track external repayments, choose who fronts the next outing and see where the money went. Friends can activate their profiles later and keep their existing history.

**Local MVP · Node.js 22.13+ · SQLite · Mock Telegram**

[Run locally](#run-locally) · [Try the mock Telegram workflow](#try-the-mock-telegram-workflow) · [Verification](#verification)

[Open the live prototype](https://hadhwaryu.github.io/hisaab-ai/) to try all five tabs with synthetic data.

[Play the browser tour](https://hadhwaryu.github.io/hisaab-ai/?tour=1) to switch tabs every three seconds. Select **Pause tab tour** to stay on a tab.

<details open>
<summary>Browse the five prototype tabs with synthetic data</summary>

[![Animated prototype tour of Home, Expenses, Pay next, Analytics, and Group](docs/screenshots/prototype-tour.gif)](https://hadhwaryu.github.io/hisaab-ai/prototype-tour.gif)

</details>

*Home → Expenses → Pay next → Analytics → Group. The GIF holds each tab for three seconds, then loops.* [Open the GIF directly](https://hadhwaryu.github.io/hisaab-ai/prototype-tour.gif).

## From outing to settled bill

Choose who fronts the bill, review the split, and share it with the group. Hisab AI updates the original mock Telegram post as repayments are reported and confirmed.

<details open>
<summary>Watch Sam’s share change from Unpaid to Sent to Paid</summary>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/telegram-repayment-confirmed.png">
  <img src="docs/screenshots/telegram-repayment-loop.gif" width="432" height="356" alt="The same mock Telegram dinner post updates Sam’s $45 share from Unpaid to Sent to Paid.">
</picture>

</details>

In this mock example, Sam reports an external payment and the post shows **Sent**. When the original payer or an admin confirms receipt, it shows **Paid ✓**. [View the still image](docs/screenshots/telegram-repayment-confirmed.png).

<details open>
<summary>See the four-step walkthrough</summary>

![Local app screenshots and illustrated mock Telegram posts show how to select attendees and draw a payer, confirm the split, share the bill, and verify repayment.](docs/screenshots/product-walkthrough.png)

</details>

## Run locally

Use Node.js 22.13 or later. The app has no npm package dependencies. On a fresh database, the seed creates a synthetic ten-person group with an empty ledger. Running it again keeps the existing seeded group.

```sh
git clone https://github.com/hadhwaryu/hisaab-ai.git
cd hisaab-ai
npm run seed
npm start
```

1. Open [127.0.0.1:3000](http://127.0.0.1:3000), keep mock user ID `1`, and select **Sign in locally**.
2. Select **+ Add expense**. Enter `Saturday dinner` and `90.00`. Keep Alex as the payer and **Equal split** selected. Under **Who’s splitting it?**, clear everyone except Alex and Sam.
3. Select **Review split**. Check that Alex and Sam each have a $45 share, then select **Confirm expense**. Look for **Expense recorded** in **Expenses**.
4. Open the dinner and select **Record payment** on Sam’s share to try a partial or full repayment. Enter a sample amount and select **Save payment**.

<details open>
<summary>See the group overview after adding sample bills and repayments</summary>

![Mobile group overview with outstanding balances, spending totals and recent expenses](docs/screenshots/overview-mobile.png)

</details>

*Running local app with synthetic bills and repayments.* [View the desktop overview](docs/screenshots/overview.png).

### Try the mock Telegram workflow

Repayments happen outside the app. Hisab AI records them. Group posts, reminders, and payment links use the local Telegram mock. Payment reminders go only to the group.

1. Open **Group** and save the chat ID `mock:-1001`. Record the group's consent, then save its visibility setting separately.
2. Confirm a sample bill. In **Mock group messages**, select **Open dashboard** on the post to open the bill. The panel updates the original post as payments are recorded.
3. As an activated member who owes a share, select **Report my payment**, then **Open payment form**. The payment enters the ledger when the member submits the form.
4. Run `/dashboard` in the mock bot to open the group overview.

Local checks cover group-post buttons, payment callbacks, and Mini App deep links. Verified live chat binding, Telegram registration, outbound delivery, and Telegram mobile compatibility remain pilot work. See the [pilot checklist](docs/pilot-checklist.md).

## One outing, from bill to repayment

The admin can suggest who pays next, then record the bill and confirm the split. The local Telegram mock posts a group summary and refreshes it as repayments are reported and confirmed. Money moves outside Hisab AI.

<details open>
<summary>How one mock group post tracks a bill through confirmation</summary>

```mermaid
flowchart TD
    A[Suggest next payer · optional] --> B[Record bill and confirm split]
    B --> C[Mock group post appears]
    C --> D[Report external repayment]
    D --> E[Post shows awaiting confirmation]
    E --> F[Confirm receipt]
    F --> G[Post shows updated balance]

    classDef optional fill:#f0f2f1,stroke:#52645d,color:#24352f,stroke-dasharray:4 3;
    classDef main fill:#164e3b,stroke:#43866f,color:#ffffff;
    classDef pending fill:#ffe3a3,stroke:#986500,color:#382600;
    class A optional;
    class B,C,D,F,G main;
    class E pending;
```

</details>

See the [local architecture](docs/architecture.md#local-mvp-runtime) for how the ledger and delivery worker fit together, the [group-first rules](docs/group-first.md) for settlement exceptions, and the [visual guide](docs/visual-guide.md) for earlier designs.

In the synthetic demo, a member reports a $10 repayment. The expense detail and the original mock group post both show it as awaiting confirmation. [Open the 10-second demo](docs/screenshots/repayment-demo.gif).

## What the app does

| Area | Workflow |
|---|---|
| Groups and activation | Administrators add placeholders, issue expiring invitations and approve claims after verifying the friend. Activation preserves the member ID and ledger. |
| Expenses and repayments | Equal or custom splits use integer cents. Confirm an expense draft, record an external payment, confirm or reject receipt, resolve a dispute, or reverse a confirmation with an audit entry. |
| Telegram | The mock bot accepts explicit commands and private draft confirmation. A durable job projects payment status onto the original mock group message. Admins can retry stale posts with a replacement. |
| Reminders | One consolidated mock group digest per local day, with quiet hours and separate totals for amounts due and amounts awaiting confirmation. Disputed and fully paid obligations are excluded. |
| Payer rotation | Random or attendance-adjusted fair selection, with opt-outs and audited overrides. Actual qualifying bills count at most one turn per payer per outing. |
| Analytics and Wrapped | Date filters, spending by category and venue, attendance, advances, personal shares, outstanding balances and positive awards. Repayments leave group spending unchanged. |

### Mobile settlement detail

<details open>
<summary>Compare payment states on a single expense</summary>

![Mobile expense detail with synthetic payment states](docs/screenshots/settlements-mobile.png)

</details>

### Spending analytics

<details open>
<summary>Explore the spending report with synthetic expenses</summary>

![Desktop spending report from synthetic expenses](docs/screenshots/analytics.png)

</details>

[View spending analytics at full size](docs/screenshots/analytics.png).

## Other ways to run locally

### Private pilot

With the owner-supplied kit extracted into the workspace, seed and run the pilot in its own ignored database.

```sh
HISAB_DB=data/pilot.db npm run seed -- private/roster.json
HISAB_DB=data/pilot.db npm start
```

Mock user `1` is the pilot administrator. Keep this mode on a trusted local machine. A mock user ID represents a test identity and requires no Telegram credentials.

### Docker

```sh
docker compose up --build -d
docker compose exec hisab npm run seed
```

The Compose file publishes to loopback and persists the SQLite store in a named volume. Compose configuration validation passed. A container build requires a running Docker daemon and was not verified in this workspace.

## Optional draft assistance

Manual entry is always available. Set `HISAB_OLLAMA_MODEL` to a model already running on the loopback Ollama endpoint at port 11434. To enable transcription as well, set `HISAB_VOICE=1` and run a whisper-compatible server on loopback port 8080 at `/v1/audio/transcriptions`. AI suggestions fill only the title and amount. Review the payer, participants and split before confirming. Adapter tests use mocked providers.

## Verification

CI runs the JavaScript syntax check and Node test suite.

```sh
npm run check
npm test
```

Run browser checks and screenshot capture locally.

```sh
npm run test:e2e
npm run screenshots
```

The browser checks use an isolated Chromium profile. Set `CHROME_BIN` if Chrome or Chromium is installed at a different path. Screenshot generation runs against its own in-memory synthetic database. See the [verification record](docs/progress.md) for coverage and remaining pilot checks.

## Design reference

<details open>
<summary>Standalone prototype and synthetic screenshots</summary>

Follow the [local preview instructions](docs/visual-guide.md#preview-the-design-prototype) to try all five prototype tabs with fictional data.

| Home | Expenses and Telegram post | Pay next |
|:--:|:--:|:--:|
| <img src="docs/screenshots/home.png" width="250" alt="Group outstanding balance, confirmed repayments, and recent activity" /> | <img src="docs/screenshots/expenses.png" width="250" alt="Group post showing payer, confirmed, reported, and unpaid shares" /> | <img src="docs/screenshots/pay-next.png" width="250" alt="Payer rotation with attendee selections and turn counts" /> |

| Analytics | Group |
|:--:|:--:|
| <img src="docs/screenshots/prototype-analytics.png" width="250" alt="Total spending and payer history" /> | <img src="docs/screenshots/group.png" width="250" alt="Group roles and activation status" /> |

These screenshots show the standalone design prototype. [Follow a \$450 dinner from split to group digest](docs/examples.md).

</details>

| Topic | Design reference |
|----|----|
| Product, roles, and permissions | [Product requirements](docs/product.md) · [V3 group-first behavior](docs/group-first.md) |
| Activation, expense sequence, settlement state, rotation, AI, and deployment | [Architecture and flows](docs/architecture.md) |
| Ledger relationships and exact splits | [Data model](docs/data.md) |
| Mini App navigation and wireframes | [UI specification](docs/ui.md) |
| Bot, API, security, and release checks | [API contracts](docs/api.md) · [Security](docs/security.md) · [Acceptance criteria](docs/implementation.md) |

## Engineering notes

- [Product scope](docs/product.md) and [authoritative group-first behavior](docs/group-first.md)
- [Architecture flows](docs/architecture.md), [data model](docs/data.md) and [local-runtime decision](docs/adr/001-local-runtime.md)
- [Implemented local API](docs/local-api.md) and [original API contract](docs/api.md)
- [UI specification](docs/ui.md), [visual guide and local prototype preview](docs/visual-guide.md#preview-the-design-prototype) and [synthetic scenarios](docs/examples.md)
- [Security and operations](docs/security.md), [pilot checklist](docs/pilot-checklist.md), [milestone gates](docs/implementation.md) and [mock delivery decision](docs/adr/002-mock-transport.md)

Keep real member rosters, payment records, and personalized prototypes outside the tracked repository in a local ignored directory. The public prototype uses synthetic examples only. Never commit private pilot data, Telegram tokens, bank details, or repayment history.

License selection remains pending.
