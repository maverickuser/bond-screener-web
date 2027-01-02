# Yield price basis (web part)

Status: design approved at G2 (2026-12-22). Decision record: [0019](../../decisions/0019-render-price-basis.md).

Goal: resync to data-processing-service's read OpenAPI 1.10.0 and show one short line under the YTM key figure when a bond's BSE price already includes accrued interest (`DIRTY`) or is a cumulative bond's (`ACCRETED`); explain every basis in the `ytm` topic. The browser does no arithmetic; "You pay" is unchanged.

- Lead plan and cross-repository design (authoritative): data-processing-service's [plan](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/yield-price-basis.md) and [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-price-basis-hld.md), with the approved requirement in that plan's folder.
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 3.1, 4.2 ("Price basis", the `ytm` topic), 5 ("Read OpenAPI 1.10.0") and 11; tests U-WEB-47, U-WEB-48, I-WEB-27 and C-WEB-02 extended in [testing-strategy.md](../../engineering/testing-strategy.md).
- Depends on `bond-page-data`: its decision 0018 and its W-1 (resync to 1.9.0) merge first.

## Gates

Mirrored from the lead plan: G1 approved 2026-12-22; G2 approved 2026-12-22; G3 approved 2026-12-22. Revised 2026-12-22 after design review round 1 (plainer lines, no `DIRTY`/`DEFAULT` row, the `ytm` text states the default, shape check and rollback order); rebased onto `bond-page-data`'s W-0.

## Tasks, in merge order (each merge to `main` deploys)

1. **W-0 Design documents** (`docs/yield-price-basis-web`): LLD, decision 0019, test IDs, this plan. After `bond-page-data`'s W-0.
2. **W-1 Resync to 1.10.0**, after the lead plan's R-GATE and `bond-page-data`'s W-1: `scripts/sync_dps_openapi.sh`, regenerated types, view types and shape checks with `priceBasis` and `priceBasisSource`, fixtures (C-WEB-01, C-WEB-02), `make check-contracts DPS_DIR=<checkout>` as PR evidence. Renders nothing new. Rollback: revert W-2 and this PR before data-processing-service reverts its D-4.
3. **W-2 Render**: `ytmKeyFigure.basis`, the line in `BondPage`, the `ytm` topic text. It reuses `priceBasisText(basis, source)`, which T9 of the [bond trading chart plan](../completed/bond-trading-chart.md) builds in `domain/yield.ts`, so W-2 merges after that T9. U-WEB-47 (the `ytmKeyFigure` case), U-WEB-48, I-WEB-27. Closes this plan (move to `docs/plans/completed/`, status file).

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| W-1 | `feat/yield-price-basis-resync` | [#63](https://github.com/maverickuser/bond-screener-web/pull/63) | in review |

## Task DAG and merge triggers

**D-0 (data-processing-service #151) merges first**: the links below to its plan, HLD and `tasks.json` resolve only after it. G3 approved 2026-12-22. Task DAG source of truth: data-processing-service's [tasks.json](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/yield-price-basis/tasks.json) (one DAG for all three repositories) and its plan's "Task DAG" section, which holds the full graph, the waves and the cross-repository merge order. G3 approved 2026-12-22.

This repository's tasks: W-0 (design, this PR; `S-WEB-DESIGN`, after bond-page-data's W-0), W-1 (resync to 1.10.0; `S-WEB`, after data-processing-service's R-GATE and bond-page-data's W-1, branching from an up-to-date `main`), W-2 (render; closes this plan). Estimated production lines: W-1 about 80, W-2 about 110.

```text
wave 1: D-0 (data-processing-service), F-0 (data-fetch-service), R-DATA-1 (data-processing-service), W-0 (bond-screener-web)

wave 15: W-1 (bond-screener-web)

wave 16: W-2 (bond-screener-web)

```

### Merge triggers and procedure

| Workflow | Trigger | Effect of a merge |
|---|---|---|
| `deploy.yml` | push to `main` (and by hand) | CI, Terraform, upload, S-WEB-01: **every merge deploys** |
| `ci.yml` | pull requests, `workflow_call` | checks |

One PR at a time, squash, each rebased onto `main`; wait for Deploy (and S-WEB-01) to succeed on the merge SHA before the next. W-0 redeploys the unchanged site; W-1 renders nothing new; W-2 shows the basis line. W-1 needs `make check-contracts DPS_DIR=<checkout>` as PR evidence against data-processing-service `main` at 1.10.0. Rollback: revert W-2, then W-1, before data-processing-service reverts its D-4. A failed deploy: stop, give the owner the run URL, fix forward. Spurious CI failures are rerun.

## Progress log

- 2026-12-22: design written (decision 0019, LLD 3.1, 4.2, 5, 11).
- 2026-12-22: task DAG written (`yield-price-basis/tasks.json` in data-processing-service; 25 tasks; G3 pending); merge triggers and procedure recorded.
- 2026-12-22: G3 critic round 1 addressed: D-1c, D-3b added; test and fixture splits, I-YLD-07 split between D-2a3 and D-2b1, R-RECOMPUTE before D-4, merge conditions, R-VALIDATE outcomes and stop variant, open owner choices Q-B and Q-C; task DAG now 27 tasks.
- 2026-12-22: G3 critic round 2 addressed: D-1c created blocked (skip path: merged with D-3a's PR URL); the fit-cap fallback applies in D-2a3 if its own run misses and in D-2b1 only if its own run misses; backfill end wording and design branch names aligned.
- 2026-12-22: G3 approved by the owner with the recommended answers (every DPS and web merge deploys; D-2a2 and D-2a3 held until R-FETCH is done; R-FETCH waits for the dataset filter from D-1c or D-3a). Stale G2-pending status text corrected.
- 2026-12-24: W-1 implemented after the lead plan's R-GATE: the copy is data-processing-service's `fbe95f7` (read OpenAPI 1.10.0); renders nothing new.
