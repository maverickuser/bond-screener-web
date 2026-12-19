# 0012 — Render the screener's derived values as the API sends them

Date: 2026-12-19
Status: accepted (G2 approved 2026-12-19; [design](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/screener-derived-values-hld.md))

## Context

The reference prototype shows these things for a bond:

- its outstanding principal;
- "Today, you pay about …" and "You get back less than you paid, by …", which decision 0008 left out because they need browser arithmetic;
- how old its price is, and whether it trades at all;
- liquidity statistics under the volume chart.

The site also works out the stale banner's age in the browser (`domain/staleness.ts`, still used by decision 0010's notice). The owner decided that the browser does no arithmetic of any kind.

data-processing-service now derives these values at read time (DPS decision 0016, read OpenAPI 1.5.0, gap analysis B2 to B6):

- The bonds and facets responses carry `latestTradeAgeDays` and `stale`.
- The details carry `lastTradeAgeDays`, `priceStale`, `thinlyTraded` and `outstandingFaceValue` (`value`, `basis`, `changedOn`). Their `cashFlows` carry `youPay`, `youReceive`, `youEarn` and `youGetBack`.
- The volume series carries `statistics`, counted from the window's first traded day.

## Decision

- **Re-sync.** The OpenAPI copy moves to 1.5.0 with `scripts/sync_dps_openapi.sh`, in the first implementation PR. That PR waits until two things hold: data-processing-service has deployed 1.5.0, and a live `GET https://bonds.kagent.app/v1/screener/facets` answers with `stale` and `latestTradeAgeDays`. That PR then makes the new properties required in the view types, the shape checks and the fixtures.
- **Stale banner.** Decision 0010's notice keeps its text, its name and its dismissal (`dismissedFor`, `onDismiss`, the preference `staleDismissedFor`).
  - Its age is the API's `latestTradeAgeDays`, and it shows when the API's `stale` is `true`.
  - `domain/staleness.ts` and the injected clock (`AppDeps.now`) are removed.
- **Bond page.**
  - The detail shows "Outstanding face value" with a line naming its basis.
  - The How to buy card adds the price-age line (always shown, emphasised when `priceStale`), a matured line, and the thin-trading line.
  - The chart adds a statistics line.
- **Cash flows.** The bond page's Cash flows section and the row's Cash flow section add You pay, Total you receive and You earn, then "In plain words".
  - The table's total row becomes "Total of these payments", so two labels never name one value.
  - For a matured bond (`bond.matured`), the values are still shown as sent, and a first sentence says it may no longer trade (owner, G2 answer Q1). The API gives the `FULL_REDEMPTION` basis only for a matured row (DPS guard, owner answer G2-R2), so no separate "fully redeemed" sentence exists; that basis keeps its face-value line, "Fully redeemed: due on {changedOn}".
- **Row detail.** It no longer shows "Outstanding principal: Not on record". List rows carry no outstanding face value (DPS decision 0016, requirement Q1), and the bond page shows it.
- **Templates in the domain, values from the API.**
  - The sentences are templates in `domain` (`plainWords.ts`, `priceAge.ts`, `faceValue.ts`, `liquidity.ts`), filled with values as sent.
  - Each template is chosen by a `null`, a boolean or an enum the API sent, or whether a list the API sent is empty.
  - Choosing a word form for one number ("1 bond"/"N bonds", "it"/"them", "today", "1 day ago") is formatting and is allowed (owner, G2 answer Q3).
  - A smaller return is shown from `youGetBack` (`LESS` and `by`), never by negating `youEarn`.
  - No new code computes a date difference, sum, product, ratio or comparison of API values (requirement AC-8). The AGENTS.md "Thin client" invariant says so.
- **Wording.** As in LLD 4.2, "Derived values: wording", approved at G2 2026-12-19.

## Consequences

- LLD sections 1, 2, 2.1, 3.1, 3.4, 4.2, 5 and 11 change with this record. AGENTS.md drops "the stale rule (staleness.ts)" in the PR that removes the file.
- Rollout:
  - data-processing-service deploys 1.5.0 first.
  - This repository's re-sync PR merges only after the live check above.
  - Then the banner and bond page PRs merge, before the cash-flow PR.
  - Rolling back this repository first is always safe.
- Tests:
  - New: U-WEB-28 to U-WEB-32, and I-WEB-19 to I-WEB-20.
  - Rewritten in place: U-WEB-10, U-WEB-14, U-WEB-27 (row detail), I-WEB-06 (W-3 removed the row detail's "Outstanding principal") and I-WEB-08.
  - Extended: U-WEB-21, U-WEB-25, U-WEB-26, C-WEB-01, C-WEB-02, I-WEB-16, I-WEB-17 and I-WEB-18.
  - Two catalogue rows share U-WEB-27 (decisions 0008 and 0010). This is recorded as tech debt; W-2 renumbers the notice's row to U-WEB-33 in the catalogue and its test names together.
- Tech debt: three older browser computations stay for a follow-up (time left to maturity, "% rated A or better", the restricted-issue threshold).
