# Bond yield (YTM) — this repository's tasks

Status: completed. W-2b, the last task, closed this plan and moved it from `active/` to `completed/`; [implementation-status.md](../implementation-status.md) records each PR's merge and deploy. Design approved at G2 and the plan at G3 (both 2026-12-21); tasks are in the lead plan's DAG.

Goal: render the yield to maturity that data-processing-service sends (read OpenAPI 1.8.0): YTM as the bond page's first key figure with its price date, street and VWAP yields and the accrued interest in Bond details, and a sortable YTM list column, with a fixed reason text whenever there is no figure. The site does no arithmetic. Decision record: [0017](../../decisions/0017-render-bond-yield.md).

- Lead high-level design (authoritative across repositories): <https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-yield-hld.md>
- Approved requirement (authoritative for scope): <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/bond-yield/requirement.md>
- Lead plan (gates and the task DAG): <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/bond-yield.md>
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 1, 3.1, 4.2 ("Yield: wording") and 5; test cases U-WEB-36 to U-WEB-39, I-WEB-22 and I-WEB-23 in [testing-strategy.md](../../engineering/testing-strategy.md)

## Tasks

In merge order. Each merge to `main` deploys.

1. **W-0 Design documents** (`docs/bond-yield`): LLD, decision 0017, test IDs, this plan.
2. **W-1 Resync to read OpenAPI 1.8.0**, only after the lead plan's owner gate R-GATE (data-processing-service D-4b deployed, its yield recompute finished, and a live details response shows `yieldToMaturity`): `scripts/sync_dps_openapi.sh`, regenerated types, fixtures with `ytm` and `yieldToMaturity`, view types (C-WEB-01, C-WEB-02). It also deletes `scripts/no_yield_labels.test.mjs` and its AGENTS.md map line and changes U-WEB-12: the guard scans `src/` recursively, generated types included, so it would fail this PR's own CI.
3. **W-2a Render the yield on the bond page**: `domain/yield.ts` (texts, compounding labels), the YTM key figure with its price date, the details rows, the `ytm` info topic and glossary term. U-WEB-36 to U-WEB-38, I-WEB-22; U-WEB-15, U-WEB-16, U-WEB-22 and I-WEB-15 (thirteen glossary terms) changed.
4. **W-2b YTM in the list**: the YTM column in Essentials, `sort=ytm` with its header, select labels and URL codec, the card label; closes this plan. U-WEB-39, I-WEB-23; U-WEB-09 and U-WEB-13 changed.
5. **W-2c Offer the YTM column to returning readers** (follow-up after the plan closed, owner report 2026-12-22): a stored column list saved before W-2b gets `ytm` once; preferences carry `v: 2`. U-WEB-06, I-WEB-12 changed.

## Progress log

- 2026-12-20: design written on branch `docs/bond-yield` (W-0).
- 2026-12-21: W-0 open as [#52](https://github.com/maverickuser/bond-screener-web/pull/52) on `docs/bond-yield`; review fixes applied.
- 2026-12-21: W-0 merged (ed52c6f). W-1 committed on `feat/bond-yield-resync`; it merges only after the owner's recompute and live checks.
- 2026-12-21: W-2a committed on `feat/bond-yield-render`, stacked on W-1 (#53): `domain/yield.ts`, the YTM key figure and the yield rows on the bond page, the `ytm` info topic and the thirteenth glossary term.
- 2026-12-22: W-2b committed on `feat/bond-yield-web-list`, based on `main` once W-2a (#54) had merged: the YTM column after Price · face value in Essentials, `ytm` in `SORT_KEYS` (default order `desc`, so the codec, the select "YTM high to low" and the header follow), the card label "YTM", and group rows without a yield. The plan is closed and moved to `completed/`.
- 2026-12-22: W-2c opened as [#56](https://github.com/maverickuser/bond-screener-web/pull/56) after the owner did not see the YTM column: a column list stored before W-2b kept it hidden.
