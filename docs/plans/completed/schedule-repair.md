# Schedule repair (web part)

Status: W-1 built 2026-12-25, one PR with the design; closed there. Deploy it, with S-WEB-01 green, before data-processing-service's task T5. Decision record: [0021](../../decisions/0021-explain-repaired-schedules.md).

Goal: explain a repaired or mismatched payment schedule with an info mark on the list and the bond page, label added and corrected payment rows, and show the reason `SCHEDULE_DIFFERS_FROM_TERMS` (AC-6 to AC-8). The browser computes nothing.

- Lead plan, requirement and cross-repository design (authoritative): data-processing-service's [plan](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/schedule-repair.md) and [HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/schedule-repair-hld.md) (decision 0038); requirement in that repository's `docs/plans/active/schedule-repair/requirement.md`
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 3.1, 4.2 ("Schedule repair") and 5; tests in [testing-strategy.md](../../engineering/testing-strategy.md)
- Depends on: data-processing-service's read-fields change (its task T3, read OpenAPI 1.13.0) merged and deployed, with a live list and details response carrying `scheduleNote`.
- Holds: data-processing-service's rule (its task T5) until W-1 is deployed with S-WEB-01 green.

## Tasks, in merge order (each merge to `main` deploys)

1. **W-0 Design documents** (`docs/schedule-repair`): LLD, decision 0021, test IDs, this plan.
2. **W-1 Resync, marks, labels and reason** (on `docs/schedule-repair`), one PR: resync to 1.13.0, regenerated types, view types, shape checks and fixtures; `SCHEDULE_DIFFERS_FROM_TERMS` and its texts; `InfoMark`; the list and bond page marks; row labels; the caption, "In plain words" and `ytm` topic wording. U-WEB-50 to U-WEB-53, I-WEB-29, I-WEB-30, U-WEB-36, C-WEB-01, C-WEB-02; `make check-contracts DPS_DIR=<checkout>` as PR evidence. About 220 production lines. The PR also updates the status file and moves this plan to `docs/plans/completed/`.

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| W-0 and W-1 | `docs/schedule-repair` | [#67](https://github.com/maverickuser/bond-screener-web/pull/67) | in review |

## Progress log

- 2026-12-25: design written (W-0).
- 2026-12-25: W-1 built on `docs/schedule-repair` with the design, against read OpenAPI 1.13.0 (data-processing-service `fec329b`).
