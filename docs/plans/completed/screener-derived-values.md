# Screener derived values

Status: completed. W-4, the last task, closed this plan and moved it from `active/` to `completed/`; [implementation-status.md](../implementation-status.md) records each PR's merge and deploy.

Goal: render the values data-processing-service now derives from stored data (gap analysis B2 to B6: outstanding face value, purchase sums with "In plain words", thin trading, price age, data age, liquidity statistics) exactly as the API sends them, and remove the browser's stale-banner arithmetic. Decision record: [0012](../../decisions/0012-render-derived-values.md). Lead repository: data-processing-service. Gates (held in the lead plan): G1 approved 2026-12-18; G2 approved 2026-12-19; G3 approved 2026-12-19 (every merge deploys).

- Requirement (authoritative for scope): linked from the high-level design below, so the link survives when data-processing-service moves its plan to `completed/`
- High-level design (authoritative across repositories): <https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/screener-derived-values-hld.md>
- Lead plan (gates and the cross-repository task DAG): linked from the high-level design above, so the link survives when data-processing-service moves that plan to `completed/`
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 3.1, 3.4, 4.2 (with "Derived values: wording") and 5; test cases U-WEB-28 to U-WEB-32 and I-WEB-19 to I-WEB-20 in [testing-strategy.md](../../engineering/testing-strategy.md)

## Scope in this repository

Each merge to `main` deploys the site. Order (HLD section 8):

1. **Design documents** (W-0, `docs/screener-derived-values-web`, this branch). Adds its row to [implementation-status.md](../implementation-status.md).
2. **Re-sync to read OpenAPI 1.5.0** (W-1). Only after data-processing-service's PR publishing 1.5.0 (its D-2) has merged and deployed, and a live `GET https://bonds.kagent.app/v1/screener/facets` answers with `stale` and `latestTradeAgeDays`; the PR records that answer as evidence (the service's smoke tests send no origin secret, so they cannot show it). `scripts/sync_dps_openapi.sh`, regenerated types, view types, shape checks and fixtures. Tests: C-WEB-01, C-WEB-02 (changed); U-WEB-25, U-WEB-26 shape cases.
3. **Stale banner from the API** (W-2, after W-1): `staleBannerText`, `StaleBanner` props (`dismissedFor`, `onDismiss` and `staleDismissedFor` kept), removal of `domain/staleness.ts` and `AppDeps.now`, AGENTS.md map text; renumbers the notice's duplicate U-WEB-27 to U-WEB-33 with its test names and removes that tech-debt row. Tests: U-WEB-10, I-WEB-08 (changed); U-WEB-33 (renumbered).
4. **Bond page lines** (W-3, after W-2): outstanding face value, price-age, matured and thin-trading lines, chart statistics. Tests: U-WEB-29, U-WEB-30, U-WEB-31; U-WEB-14, U-WEB-21, U-WEB-26 (changed); I-WEB-17 (changed).
5. **Purchase rows and "In plain words"** (W-4, after W-3) in the bond page's Cash flows and the row's Cash flow. Tests: U-WEB-28, U-WEB-32; U-WEB-25, U-WEB-27 row detail (changed); I-WEB-16, I-WEB-18 (changed); I-WEB-19, I-WEB-20. U-WEB-32 and I-WEB-19 assert the lines of W-2 and W-3 too, so W-4 merges last. W-4 also closes the plan: it moves this file to `docs/plans/completed/`, updates the links to it (AGENTS.md, `docs/README.md`, the active plans README, the LLD status line) and records the close in the status file.

The order is a chain, W-1 then W-2, W-3 and W-4, built as one stack (each branch on the one before) and merged one at a time from the bottom; W-1 starts only after the D-GATE check confirms DPS 1.5.0 is live.

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| W-0 | `docs/screener-derived-values-web` | [#42](https://github.com/maverickuser/bond-screener-web/pull/42) | merged (194b530) |
| W-1 | `feat/screener-derived-values-resync` | [#43](https://github.com/maverickuser/bond-screener-web/pull/43) | merged (62e5fd7) |
| W-2 | `feat/screener-derived-values-banner` | [#44](https://github.com/maverickuser/bond-screener-web/pull/44) | in review, stacked on W-1 |
| W-3 | `feat/screener-derived-values-bond-lines` | [#46](https://github.com/maverickuser/bond-screener-web/pull/46) | in review, stacked on W-2 |
| W-4 | `feat/screener-derived-values-plain-words` | [#47](https://github.com/maverickuser/bond-screener-web/pull/47) | in review, stacked on W-3 |

## Progress log

- 2026-12-18: design written on `docs/screener-derived-values` (LLD, decision 0010 at the time, test IDs, tech debt); the wording awaits the owner's approval at G2.
- 2026-12-19: revised for design review round 1 and the owner's G2 answers: rebased onto #38 and #39, record renumbered 0011 (0012 since #40 took 0011), banner text from #38, the face-value, price-age, thin-trading and plain-words wording, the matured sentence (Q1), statistics from the first traded day (Q2), word forms allowed (Q3), the chain order and the close-out.
- 2026-12-19: G2 approved by the owner, wording included. Owner answer G2-R2: the API gives `FULL_REDEMPTION` only for a matured bond, so the "fully redeemed" sentence is dropped and the matured sentence follows `bond.matured` alone.
- 2026-12-19: rebased onto #40 and #41; #40 took web decision 0011 (dense filter rail), so this record is 0012.
- 2026-12-19: W-0 merged (194b530). D-GATE confirmed by the owner: data-processing-service D-2 (#127, `155ea8a`) deployed, and `GET https://bonds.kagent.app/v1/screener/facets` answered `latestTradeAgeDays: 68` and `stale: true`. W-1 re-synced the read OpenAPI copy to 1.5.0 at `155ea8a`, regenerated the types and made the new properties required in the view types, shape checks and fixtures.
- 2026-12-19: W-2 committed on `feat/screener-derived-values-banner`, stacked on W-1: the stale banner takes `latestTradeAgeDays` and `stale` from the API (`staleBannerText` in `domain/priceAge.ts`); `domain/staleness.ts` and `AppDeps.now` are removed; the notice's duplicate U-WEB-27 is renumbered U-WEB-33 and its tech-debt row removed.
- 2026-12-19: W-3 committed on `feat/screener-derived-values-bond-lines`, stacked on W-2: the bond page shows "Outstanding face value" with its basis line, the How to buy card the price-age, matured and thin-trading lines, and the chart the statistics paragraph, all from the API's values; the row detail drops "Outstanding principal". The mock serves the part-repayment, matured, stale and no-face-value fixtures for one bond; the part-repayment fixture's `bond.tradedVolume` now equals its 1M trading row (6).
- 2026-12-19: W-4 committed on `feat/screener-derived-values-plain-words`, stacked on W-3: the bond page's Cash flows and the row's Cash flow show "Total of these payments", then the purchase rows (`purchaseRows`) and "In plain words" (`plainWords`, `domain/plainWords.ts`) through one component, `PurchaseSummary`. W-1 review R1: the 1- and 4-bond fixtures now repay ₹1,00,000 per bond, the face value their price implies, so their return is `MORE`; the part-repayment fixture's price is ₹700, so it is the `LESS` case; the "render exactly as sent" case (AC-8) is the unit test U-WEB-32 with deliberately inconsistent values. R3: the App test's details answer has no close price, matching its `youPay: null`. R4: U-WEB-25 accepts a negative `youEarn` with `LESS`. The no-face-value bond's default series is a new fixture in which nothing traded (I-WEB-20). This plan moves to `completed/`.
