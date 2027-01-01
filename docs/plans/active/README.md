# Active plans

A change that takes more than one PR, or more than one session, gets a plan here before work starts. A one-PR change needs no plan; its PR description is enough.

- Name the file after the change: `<slug>.md`, matching the branch slug.
- Start with the goal, the decision records it implements, and the PRs in order, each with its scope and test-case IDs.
- Keep a short progress log at the end and update it in every PR of the change.
- When the last PR merges, move the file to `../completed/` in that PR.

Active plans: [bond-trading-chart](bond-trading-chart.md), the price, yield and trading chart (decision 0045; lead plan in data-processing-service), [yield-price-basis](yield-price-basis.md), rendering a bond's price basis (decision 0019; lead plan in data-processing-service; after bond-page-data), and [yield-near-maturity](yield-near-maturity.md), the "Too close to maturity" text (decision 0020; G2 passed 2026-12-24; lead plan in data-processing-service; after yield-price-basis's W-1). Completed: [yield-reasons](../completed/yield-reasons.md), the reason behind "Not applicable" (decision 0039, closed in T3), [schedule-repair](../completed/schedule-repair.md), explaining repaired and mismatched payment schedules (decision 0021, closed in W-1), [bond-page-data](../completed/bond-page-data.md), rendering the bond page data and Previous and Next (decision 0018, closed in W-3), [bond-yield](../completed/bond-yield.md), rendering the bond yield (decision 0017, closed in W-2b), [bond-screener-webapp](../completed/bond-screener-webapp.md), the bond screener site (closed in W19), and [screener-derived-values](../completed/screener-derived-values.md), rendering the screener's derived values (decision 0012, closed in W-4).
