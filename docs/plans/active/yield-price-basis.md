# Yield price basis (web part)

Status: design approved at G2 (2026-12-22). Decision record: [0019](../../decisions/0019-render-price-basis.md).

Goal: resync to data-processing-service's read OpenAPI 1.10.0 and show one short line under the YTM key figure when a bond's BSE price already includes accrued interest (`DIRTY`) or is a cumulative bond's (`ACCRETED`); explain every basis in the `ytm` topic. The browser does no arithmetic; "You pay" is unchanged.

- Lead plan and cross-repository design (authoritative): data-processing-service's [plan](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/yield-price-basis.md) and [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-price-basis-hld.md), with the approved requirement in that plan's folder.
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 3.1, 4.2 ("Price basis", the `ytm` topic), 5 ("Read OpenAPI 1.10.0") and 11; tests U-WEB-47, U-WEB-48, I-WEB-27 and C-WEB-02 extended in [testing-strategy.md](../../engineering/testing-strategy.md).
- Depends on `bond-page-data`: its decision 0018 and its W-1 (resync to 1.9.0) merge first.

## Gates

Mirrored from the lead plan: G1 approved 2026-12-22; G2 approved 2026-12-22; G3 pending. Revised 2026-12-22 after design review round 1 (plainer lines, no `DIRTY`/`DEFAULT` row, the `ytm` text states the default, shape check and rollback order); rebased onto `bond-page-data`'s W-0.

## Tasks, in merge order (each merge to `main` deploys)

1. **W-0 Design documents** (`docs/yield-price-basis`): LLD, decision 0019, test IDs, this plan. After `bond-page-data`'s W-0.
2. **W-1 Resync to 1.10.0**, after the lead plan's R-GATE and `bond-page-data`'s W-1: `scripts/sync_dps_openapi.sh`, regenerated types, view types and shape checks with `priceBasis` and `priceBasisSource`, fixtures (C-WEB-01, C-WEB-02), `make check-contracts DPS_DIR=<checkout>` as PR evidence. Renders nothing new. Rollback: revert W-2 and this PR before data-processing-service reverts its D-4.
3. **W-2 Render**: `priceBasisText`, `ytmKeyFigure.basis`, the line in `BondPage`, the `ytm` topic text. U-WEB-47, U-WEB-48, I-WEB-27. Closes this plan (move to `docs/plans/completed/`, status file).

## PRs

| Task | Branch | PR | State |
|---|---|---|---|

## Progress log

- 2026-12-22: design written (decision 0019, LLD 3.1, 4.2, 5, 11).
