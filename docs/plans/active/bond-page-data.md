# Bond page data (webapp)

Status: design approved at G2 on 2026-12-22 (written 2026-12-20; revised 2026-12-21; rebased 2026-12-22 onto `main` at `abce7c9`).

Goal: render the bond page data data-processing-service sends in read OpenAPI 1.9.0 (names, industry, issuer, issue, tax, guarantee and redemption terms), filter by industry, tax treatment and the issuer's listed shares, show the BSE short name in the row detail, show the option flag beside the yield, search bond names, and step through the reader's list with Previous and Next. Decision record: [0018](../../decisions/0018-bond-page-data-and-previous-next.md).

- Lead high-level design (authoritative across repositories, with the requirement, gates and task DAG): <https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-page-data-hld.md>
- Lead plan: <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/bond-page-data.md>
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 1, 3.1 to 3.4, 4.2, 5 and 11; test cases U-WEB-40 to U-WEB-46 and I-WEB-24 to I-WEB-26 in [testing-strategy.md](../../engineering/testing-strategy.md)
- `bond-yield` is merged and deployed (2026-12-22): this repository's W-1, W-2a and W-2b are on `main` (OpenAPI copy at 1.8.0, YTM first among the bond page's key figures, the YTM list column and sort). No task waits for it; on the DPS side V16 follows the deployed V15 and the read OpenAPI 1.9.0 builds on 1.8.0. Every task rebases onto `main` (LLD sections 1, 3.1, 4.2 and 5).

## Scope in this repository

In merge order. Each merge to `main` deploys (`deploy.yml`: CI, Terraform, upload, S-WEB-01).

1. **W-0 Design documents** (`docs/bond-page-data`): LLD, decision 0018, test IDs, this plan; decisions 0006 and 0013 record the supersession.
2. **W-1 Resync to 1.9.0** (after the lead plan's D-GATE; the copy is at 1.8.0): OpenAPI copy, generated types, view types, shape checks, fixtures. C-WEB-01, C-WEB-02. Renders nothing new.
3. **W-2 Fields and filters**: `bondFields.ts` (with `optionFlag`), the bond page's new rows and the option flags under the YTM key figure (first among the key figures since the yield's W-2a), the industry as the Bond cell's second line (the Essentials set also holds the YTM column after Price · face value), the industry filter, the tax treatment and listed-shares chip groups, row industry, row-detail short name, tax treatment and issuer's shares, search placeholder, the "needs data" entries and the NSE line removed. U-WEB-40 to U-WEB-42, U-WEB-46, I-WEB-24; U-WEB-14 and U-WEB-18 changed.
4. **W-3 Previous and Next**: `readBond` list context, `bondHref` with the list query, `getPosition` (the canonical query includes `sort=ytm` when the reader sorted by yield), `positionText`, the bond page's `nav`, "← All bonds" with the query. U-WEB-43 to U-WEB-45, I-WEB-25, I-WEB-26.

## PRs

| Task | Branch | PR | State |
|---|---|---|---|

## Progress log

- 2026-12-20: G1 approved; design written in `docs/bond-page-data` (W-0), committed 2026-12-22.
- 2026-12-21: critic round 1 and the owner's answers applied (filters for tax treatment and listed shares, short name on rows, the option flag and its passed wording); still uncommitted.
- 2026-12-22: G2 approved. Committed and rebased onto `main` at `abce7c9`, after decision 0017 (yield) merged: the holds on the lead plan's D-1, D-4a and D-4b and on W-1 are lifted; decision 0018 is the next free number; the OpenAPI copy is at 1.8.0, so W-1 here goes to 1.9.0.
