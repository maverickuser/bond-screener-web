# Too close to maturity (web part)

Status: design written 2026-12-24; G2 passed 2026-12-24. Decision record: [0020](../../decisions/0020-too-close-to-maturity-text.md).

Goal: resync to data-processing-service's read OpenAPI 1.11.0 and show the reason `TOO_CLOSE_TO_MATURITY` as "Too close to maturity", with its long text, wherever a yield reason shows; ship before the service writes the value.

- Lead plan and cross-repository design (authoritative): data-processing-service's [plan](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/yield-near-maturity.md) and [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-near-maturity-hld.md) (decision 0032); requirement in that repository's `docs/plans/active/yield-near-maturity/requirement.md`
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 4.2 ("Yield: wording") and 5 ("Read OpenAPI 1.11.0"); tests U-WEB-49 and I-WEB-28, with U-WEB-36, C-WEB-01 and C-WEB-02 extended, in [testing-strategy.md](../../engineering/testing-strategy.md)
- Depends on: the yield-price-basis plan's W-1 (resync to 1.10.0) merged here, and data-processing-service's N-1 (1.11.0) on its `main`.

## Gates

Mirrored from the lead plan: G1 approved 2026-12-24; G2 passed 2026-12-24; G3 passed 2026-12-24 under the owner's standing approval (merges proceed without per-merge approval, except the owner stops named in the lead plan's Merge triggers).

## Tasks, in merge order (each merge to `main` deploys)

1. **W-0 Design documents** (`docs/yield-near-maturity-web`): LLD, decision 0020, test IDs, this plan. After the lead plan's N-0.
2. **W-1 Resync to 1.11.0 and text** (`feat/too-close-to-maturity-text`): `scripts/sync_dps_openapi.sh ../data-processing-service`, regenerated types, `YIELD_REASONS`, `YIELD_REASON_TEXT`, fixtures (C-WEB-01, C-WEB-02), U-WEB-49, I-WEB-28; `make check-contracts DPS_DIR=<checkout>` as PR evidence. About 30 production lines. Its Deploy (and S-WEB-01) must succeed before the lead plan's N-2 merges. Rollback: only after the service has reverted N-2 and recomputed.
3. **W-2 Close** (after the lead plan's R-CHECK; the lead's N-3 follows it): as the bond-yield web plan closed, record the result in the progress log, fill the PR table with each PR and its merge commit, move this plan to `docs/plans/completed/` and repoint links to it, and point the lead-plan and HLD links at data-processing-service's `docs/plans/completed/yield-near-maturity.md` path; update the status file.

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| W-1 | `feat/too-close-to-maturity-text` | [#65](https://github.com/maverickuser/bond-screener-web/pull/65) | in review |

## Task DAG

In the lead plan's Task DAG section (its `tasks.json`). Web tasks: W-0 `docs/yield-near-maturity-web`, W-1 `feat/too-close-to-maturity-text` (after W-0 and the service's N-1), W-2 `docs/yield-near-maturity-web-close` (after W-1 and the service's R-CHECK; the service's N-3 closes last).

## Progress log

- 2026-12-24: design written (W-0) for G2.
- 2026-12-24: G2 passed; design and plan review rounds addressed; orchestrator decisions Q1 (a), Q2 (a), Q3 (a) and C8.
- 2026-12-24: G3 passed 2026-12-24 under the owner's standing approval.
- 2026-12-25: W-1 committed: copy resynced to 1.11.0 (data-processing-service 2015de6), text and tests added.
