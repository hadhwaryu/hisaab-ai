# README workflow visuals

Status **Implemented**

## Problem

The README contains 17 Mermaid diagrams. Twelve also appear verbatim in the docs. Expense entry, repayment status, and the original architecture appear in several forms. A reader trying the app should be able to follow one outing quickly and find the deeper flows when needed.

## Proposed design

Keep the quick start and mobile overview near the top. Follow them with one workflow diagram showing the typical outing.

**Pick a payer → Record and split the bill → Report an external repayment → Confirm receipt → Update the mock group post**

Payer rotation is optional. The group post can also appear when the bill is first confirmed, then refresh as reports and confirmations come in. The diagram and its surrounding copy must make both points clear.

Use the app's forest green for the main path, muted amber for awaiting confirmation, and neutral styling for optional actions. Label each state in text. Use short labels and a vertical layout so the flow stays legible at phone width.

Place the technical overview in the architecture guide and link to it from the README. Keep the product rules, exception paths, and historical diagrams in their existing docs or the visual guide. Retain the five README diagram versions that do not already appear verbatim elsewhere.

Keep the static mobile overview as the lead image. Create one optional, manually opened 8–12 second demo from the running synthetic app. Show the expense detail, a repayment report, and the resulting mock group-post update. Include a static caption that explains the same sequence. Publish the animation only if the key labels remain readable at 390 px and the file fits within 2 MB.

## Acceptance criteria

| Requirement | Verification |
|---|---|
| 1. The README has one workflow diagram and links to architecture and the visual guide. | Count diagram blocks and check the local links. |
| 2. Every pre-existing diagram remains reachable from the README. | Compare the original Mermaid blocks with the final docs and follow the archive links. |
| 3. Current visuals accurately describe the local MVP. | Compare the steps to group-first rules and the browser smoke test. Verify external payment, receipt confirmation, and mock delivery. |
| 4. The workflow and screenshots fit on mobile and desktop in light and dark mode. | Check at 390 px and 1440 px in Chromium. Verify labels are legible and the page has no horizontal overflow. |
| 5. Any demo uses synthetic data and communicates its outcome without requiring animation. | Inspect the exported asset and its caption, verify size and duration, and confirm playback requires opening the demo. |

## Scope

Documentation, synthetic screenshots, and an optional demo asset. Capture the demo using the existing local test fixture. No app UI changes, live Telegram traffic, or new external services are required. Leave GitHub publication to the shipping phase.

## Completed implementation plan

1. Move the local runtime diagram to the architecture guide and any unique older diagrams to the visual guide. Compare Mermaid blocks against the baseline.
2. Replace the README's diagram sections with a vertical, labeled outing flow. Keep the synthetic screenshots and link to the deeper guides.
3. Evaluate an optional click-to-open demo against the size, legibility, and playback criteria. Verify links and preview the README at both widths in both themes.
