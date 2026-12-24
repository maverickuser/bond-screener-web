# Bond page data (webapp)

Status: design approved at G2 on 2026-12-22 (written 2026-12-20; revised 2026-12-21; rebased 2026-12-22 onto `main` at `abce7c9`, and again at `f2127d7` after #56).

Goal: render the bond page data data-processing-service sends in read OpenAPI 1.9.0 (names, industry, issuer, issue, tax, guarantee and redemption terms), filter by industry, tax treatment and the issuer's listed shares, show the BSE short name in the row detail, show the option flag beside the yield, search bond names, and step through the reader's list with Previous and Next. Decision record: [0018](../../decisions/0018-bond-page-data-and-previous-next.md).

- Lead high-level design (authoritative across repositories, with the requirement, gates and task DAG): <https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-page-data-hld.md>
- Lead plan: <https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/active/bond-page-data.md>
- This repository's design: [LLD](../../specs/bond-screener-web-lld.md) sections 1, 3.1 to 3.4, 4.2, 5 and 11; test cases U-WEB-40 to U-WEB-46 and I-WEB-24 to I-WEB-26 in [testing-strategy.md](../../engineering/testing-strategy.md)
- `bond-yield` is merged and deployed (2026-12-22): this repository's W-1, W-2a and W-2b are on `main` (OpenAPI copy at 1.8.0, YTM first among the bond page's key figures, the YTM list column and sort). No task waits for it; on the DPS side V16 follows the deployed V15 and the read OpenAPI 1.9.0 builds on 1.8.0. Every task rebases onto `main` (LLD sections 1, 3.1, 4.2 and 5).

## Scope in this repository

In merge order. Each merge to `main` deploys (`deploy.yml`: CI, Terraform, upload, S-WEB-01).

1. **W-0 Design documents** (`docs/bond-page-data`): LLD, decision 0018, test IDs, this plan; decisions 0006 and 0013 record the supersession.
2. **W-1 Resync to 1.9.0** (after the lead plan's D-GATE; the copy is at 1.8.0): OpenAPI copy, generated types, view types, shape checks, fixtures. C-WEB-01, C-WEB-02. Renders nothing new.
3. **W-2 Fields and filters** (two PRs, W-2a the bond page fields and option flag, W-2b the list filters, rows and search, in parallel after W-1): `bondFields.ts` (with `optionFlag`), the bond page's new rows and the option flags under the YTM key figure (first among the key figures since the yield's W-2a), the industry as the Bond cell's second line (the Essentials set also holds the YTM column after Price · face value), the industry filter, the tax treatment and listed-shares chip groups, row industry, row-detail short name, tax treatment and issuer's shares, search placeholder, the "needs data" entries and the NSE line removed. U-WEB-40 to U-WEB-42, U-WEB-46, I-WEB-24; U-WEB-14 and U-WEB-18 changed.
4. **W-3 Previous and Next**: `readBond` list context, `bondHref` with the list query, `getPosition` (the canonical query includes `sort=ytm` when the reader sorted by yield), `positionText`, the bond page's `nav`, "← All bonds" with the query. U-WEB-43 to U-WEB-45, I-WEB-25, I-WEB-26.

Stored preferences rule: any change to the default column set (the Essentials set) needs a `bs-prefs` version bump, so stored preferences written under the old default are not read as a choice. W-2b adds no column and leaves the default set unchanged (the industry is the Bond cell's second line), so it needs no bump and does not conflict with web PR #56 (YTM column ticked by default). W-0 was rebased after #56 merged (onto `f2127d7`) and `make check-docs` rerun.

## Task DAG

Generated from the lead plan's `docs/plans/active/bond-page-data/tasks.json` in data-processing-service (authoritative; this copy is regenerated from it); revised after the G3 plan critique, rounds 1 and 2; G3 approved 2026-12-22. The lead plan holds the merge triggers and procedure.

Task split against the HLD's rollout (section 8), to keep each PR within about 400 production lines and safe to deploy alone: D-1 is D-1a (V16 and the `withholdRawValue` key, unused by any shipped contract) and D-1b (NSDL v5); D-3 is D-3a (selection, admission and the ordinary send after a group's commit), D-3b1 (catch-up delivery and stop reasons), D-3b2 (refetch list, handler, metric and logs) and D-3c (function, role, workflow, script); D-4a is D-4a1 (list domain) and D-4a2 (details and position domain); D-4b is D-4b1 (read plumbing, not exposed), D-4b2 (position route, throttle, alarms, S-08) and D-4b3 (parser, route, responses, read OpenAPI 1.9.0, written once). The web's W-2 is W-2a (bond page fields and the option flag) and W-2b (list filters, rows, search). D-RUN is R-RUN (reprocess) and R-REFETCH (list-refetch and paced forced NSDL runs); D-GATE is R-GATE. Every implementation task updates `docs/plans/implementation-status.md` in its own PR.

**Merge conditions** (the owner confirms before each merge): for D-1a, D-1b and D-2, no NSDL or BSE job queued or processing, not between 20:00 IST and that day's bhavcopy processing, and no `recompute-yields` or `reprocess-sources` workflow running (V16 runs without `lock_timeout`, LLD 22.1; the contract bumps fail jobs pinned to the old versions).

**Checkpoints for the file expiry** (about 2027-01-18; critical path D-0, D-1a, D-1b and D-2, D-3a, D-3b1, D-3b2, D-3c, R-RUN):

- D-1b deployed by 2027-01-08; otherwise the owner decides that day on the full NSDL refetch (HLD section 8).
- D-3c deployed by about 2027-01-13.
- The first R-RUN pass (BSE and NSDL) by 2027-01-15 at the latest.
- If a checkpoint is missed: the full NSDL refetch is the fallback (forced NSDL runs at the fetch service for every universe ISIN, listed by the refetch list after D-1b), and BSE short names come only from bhavcopies processed after D-2.

**W-1 branches from `main`.** W-0's tasks.json `branch` (`docs/bond-page-data-web`) differs from its real branch (`actual_branch`, `docs/bond-page-data`) only because the validator wants one branch per task; W-1 starts after W-0 and R-GATE have merged, from an up-to-date `main`, not from either name.

**Owner-only steps.** R-RUN, R-REFETCH and R-GATE are owner steps; agents never run `reprocess-sources.yml`, `recompute-yields.yml`, `deploy.yml` or the fetch service's runs. R-GATE requires R-RUN (HLD section 8); R-REFETCH blocks nothing, and D-5 records it and any `previouslyFailed` retries as open owner operations in the status file.

```mermaid
flowchart TD
  subgraph S-DPS["S-DPS · data-processing-service"]
    D-0["D-0: Design documents: HLD, LLD sections 2.2, 13.2, 15.3, 15.8, 16, 20.6-20.14, 22.1, 23, 25, decisions 0022-0026, test IDs, tech debt, plan, tasks.json<br/>design · planned"]
    D-1a["D-1a: Migration V16 (27 nullable securities columns, security_short_name on summaries, security_guarantees with NULLS NOT DISTINCT identity, login role processing_reprocess and grants); contract-model key withholdRawValue and field errors stored and served without rawValue when the contract withholds it (no shipped contract sets it yet)<br/>code · planned"]
    D-1b["D-1b: NSDL contracts v5: nsdl-security-json-v5 and nsdl-security-mapping-v5 (C1-C9 scalars, option texts, guarantees collection to security_guarantees; guaranteedBy, guaranteeNature, otherDetails marked withholdRawValue), append-only guarantee writer target, sanitised real six-file NSDL fixtures<br/>contract · planned"]
    D-3a["D-3a: ReadmitStoredJobs selection and admission, not yet invoked: per ordering group under the admission lock, latest completed candidate, SKIPPED rules (current version, older than 29 days, newer non-failed job), reprocess identity (key reprocess:{label}:{jobId}, event id urn:bond-platform:reprocess:..., copied event), payload hash, pinned current contracts, FILE_PROCESSING outbox event and the ordinary send of that event after the group's commit through the existing dispatcher; admission repository reads<br/>code · planned"]
    D-3b1["D-3b1: ReadmitStoredJobs catch-up delivery and stop reasons, not yet invoked: catch-up of the label's pending FILE_PROCESSING events per group (500 sends or 60 s cap, delivered count), SEND_FAILED on a failed send after commit (unsent count, nextGroup), LOCK_TIMEOUT and DATABASE_ERROR roll back one group, CATCH_UP_LIMIT, TIME_BUDGET from an injected deadline<br/>code · planned"]
    D-3b2["D-3b2: JdbcRefetchList (one read-only statement, 10 s timeout), SourceReprocessHandler (both payloads, strict validation, 4-minute budget passed to the use case), ReadmittedJobs metric and the log lines Stored job readmitted, Reprocess event not sent, Reprocess batch; check_lambda_package.sh handler list; AGENTS.md lambda/ map line<br/>code · planned"]
    D-3c["D-3c: source-reprocess function (handler SourceReprocessHandler, 300 s, reserved concurrency 1, no trigger) and least-privilege role (sqs:SendMessage on the processing queue, rds-db:connect as processing_reprocess, logs, ENIs; no S3); .github/workflows/reprocess-sources.yml (workflow_dispatch, main only, prod, OIDC); scripts/reprocess_sources.sh (AWS_MAX_ATTEMPTS=1, --cli-read-timeout 360, cursor loop, 30 s waits, refetch-isins artifact) with script tests; AGENTS.md workflow and script lists; runbook pointer (LLD 25.5)<br/>infra · planned"]
  end
  subgraph S-BSE["S-BSE · data-processing-service"]
    D-2["D-2: BSE contracts v3: bse-debt-bhavcopy-csv-v3 and bse-debt-bhavcopy-mapping-v3 (sc_name trimmed to security_short_name), summary upsert writes the column, real-header fixture replacing BSE_fgroup01012026.csv<br/>contract · planned"]
  end
  subgraph S-SCR-LIST["S-SCR-LIST · data-processing-service"]
    D-4a1["D-4a1: Screener list domain, unused by any route: ScreenerSecurityRow/ScreenerBond fields (bond name, latest BSE short name, former names, finest industry, TaxTreatment, SharesListed), ScreenerFilters (industry group, taxTreatment and sharesListed chip groups; 18 filter rows), ScreenerBondMatcher (q over bond name, short name, former names; industry OR group; two chip groups), ScreenerFacets (industries top 40 plus selected, industryNotKnownCount, two groups)<br/>code · planned"]
  end
  subgraph S-SCR-PAGE["S-SCR-PAGE · data-processing-service"]
    D-4a2["D-4a2: Screener details and position domain, unused by any route: OptionDates (one distinct date from the deadline text or none), OptionTerms (on-record rule, firstDate, firstDatePassed against asOfDate), Guarantor (allow-list CORPORATE/GOVERNMENT, else no name, nature or details), BondPosition (one O(n) pass with the list's matcher and ScreenerPage comparator)<br/>code · planned"]
  end
  subgraph S-SCR-INFRA["S-SCR-INFRA · data-processing-service"]
    D-4b2["D-4b2: Position route infrastructure: API Gateway route GET /v1/screener/bonds/{isin}/position with throttle 10/s burst 20, alarms screener-position-latency (p95 > 300 ms, 3 of 5, Refreshed=false) and screener-position-5xx (> 1% for 5 min), smoke S-08 in smoke.yml<br/>infra · planned"]
  end
  subgraph S-SCR-READ["S-SCR-READ · data-processing-service"]
    D-4b1["D-4b1: Screener read plumbing, not exposed: copy statement 1 reads names, industry, tax_free, issuer_cin and the latest summary's security_short_name; JdbcBondDetailSource reads the LLD 15.3 fields and guarantees (four statements, one transaction, 5 s timeout) into BondDetail with OptionTerms and Guarantor; ScreenerListScope takes the new filters (old tokens unchanged without them); GetScreenerBondPosition use case; I-SCR-15a seed at worst-case lengths; LLD 20.9 memory figures verified<br/>code · planned"]
    D-4b3["D-4b3: Expose and document: ScreenerQueryParser (industry 20x256, industryNotKnown, taxTreatment, sharesListed; position parameters as the list's, groupBy/group/pageToken/quantity refused), controller position route, row fields bseShortName/industry/taxTreatment/sharesListed, facets industries/industryNotKnownCount/groups, details names/issuer/issue/tax/guarantee/redemption, position response, request log and metrics Route=position, read OpenAPI 1.9.0 (YAML and JSON twin, JobError.rawValue 'or withheld by its contract'), AGENTS.md routes<br/>code · planned"]
  end
  subgraph S-RUN["S-RUN · data-processing-service"]
    R-RUN["R-RUN: OWNER: read securitiesCountWithoutDetails; Actions -> Reprocess sources on main: dataset BSE, then NSDL, one label; a new label for previouslyFailed groups after the 22:00 IST sweep. Before 2027-01-18, never 20:00-22:00 IST (agents never run it)<br/>release · planned"]
  end
  subgraph S-REFETCH["S-REFETCH · data-processing-service"]
    R-REFETCH["R-REFETCH: OWNER: Reprocess sources in list-refetch mode, then forced NSDL runs at the fetch service (POST /v1/events/nsdl-bond-data/runs, force: true) for the listed ISINs, slowly (fetch decision 0005)<br/>release · planned"]
  end
  subgraph S-GATE["S-GATE · data-processing-service"]
    R-GATE["R-GATE: OWNER GATE (D-GATE): D-4b3 deployed and smoke (S-01, S-02, S-06 to S-08) green, R-RUN done (done: true for BSE and NSDL), a live GET https://bonds.kagent.app/v1/screener/bonds/{isin} shows names, and a live .../position answers<br/>release · planned"]
  end
  subgraph S-WEB["S-WEB · bond-screener-web"]
    W-0["W-0: Design documents: LLD sections 1, 3.1-3.4, 4.2, 5, 11; decision 0018 (supersedes parts of 0006 and 0013); test IDs U-WEB-40 to 46, I-WEB-24 to 26; plan<br/>design · planned"]
    W-1["W-1: Resync to read OpenAPI 1.9.0: sync script copy and provenance, regenerated types, view types, shape checks, fixtures with the 1.9.0 properties and position- fixtures (bond-detail-page-data.json); renders nothing new<br/>contract · planned"]
  end
  subgraph S-WEB-PAGE["S-WEB-PAGE · bond-screener-web"]
    W-2a["W-2a: Bond page fields and the option flag: src/domain/bondFields.ts (sharesListedText, taxTreatmentText, taxText, guarantorText, optionFlag), Bond details rows (names, former names, four industry levels, CIN, shares listed, nature, issue mode and dates, tax, guarantee and guarantors, redemption type, call and put option texts), call/put flags under the YTM key figure (call first) and leading each option row<br/>code · planned"]
  end
  subgraph S-WEB-LIST["S-WEB-LIST · bond-screener-web"]
    W-2b["W-2b: List filters and rows: IndustryFilter (facets industries with counts, Not known, 20-value cap, active tags, URL), Tax treatment chip group under More filters and Issuer's shares under Issuer (facet counts, tags, URL, no empty-state suggestion), industry as the Bond cell's second line on rows and cards, row detail BSE short name / tax treatment / issuer's shares, NSE symbol line and the four 'needs data' entries removed, search label and placeholder 'Search bond name, issuer, ISIN or BSE code'<br/>code · planned"]
  end
  subgraph S-WEB-NAV["S-WEB-NAV · bond-screener-web"]
    W-3["W-3: Previous and Next: readBond list context (from=list), bondHref with the list query on row links and 'View full details', getPosition (canonical query, sort=ytm when chosen, volume period from preferences), positionText, the bond page nav ('3 of 779', Previous, Next named by issuer), '<- All bonds' with the query; closes the web plan (move to docs/plans/completed/, status file)<br/>code · planned"]
  end
  subgraph S-CLOSE["S-CLOSE · data-processing-service"]
    D-5["D-5: Close the plan: move docs/plans/active/bond-page-data(.md) to docs/plans/completed/, update implementation-status.md (recording R-REFETCH and any previouslyFailed retries as open owner operations) and tech-debt.md<br/>docs · planned"]
  end
  D-0 --> D-1a
  D-1a --> D-1b
  D-1b --> D-3a
  D-3a --> D-3b1
  D-2 --> D-3b1
  D-3b1 --> D-3b2
  D-3b2 --> D-3c
  D-1a --> D-2
  D-0 --> D-4a1
  D-0 --> D-4a2
  D-1a --> D-4b1
  D-4a1 --> D-4b1
  D-4a2 --> D-4b1
  D-0 --> D-4b2
  D-4b1 --> D-4b3
  D-4b2 --> D-4b3
  D-3c --> R-RUN
  R-RUN --> R-REFETCH
  D-4b3 --> R-GATE
  R-RUN --> R-GATE
  W-0 --> W-1
  R-GATE --> W-1
  W-1 --> W-2a
  W-1 --> W-2b
  W-2a --> W-3
  W-2b --> W-3
  W-3 --> D-5
  R-GATE --> D-5
  D-3c --> D-5
  D-4b3 --> D-5
  classDef merged fill:#d3f9d8,stroke:#2b8a3e
  classDef approved fill:#e7f5ff,stroke:#1971c2
  classDef pr_open fill:#fff9db,stroke:#e67700
  classDef blocked fill:#ffe3e3,stroke:#c92a2a
```

Waves:

```text
wave 1: D-0 (data-processing-service), W-0 (bond-screener-web)
wave 2: D-1a (data-processing-service), D-4a1 (data-processing-service), D-4a2 (data-processing-service), D-4b2 (data-processing-service)
wave 3: D-1b (data-processing-service), D-2 (data-processing-service), D-4b1 (data-processing-service)
wave 4: D-3a (data-processing-service), D-4b3 (data-processing-service)
wave 5: D-3b1 (data-processing-service)
wave 6: D-3b2 (data-processing-service)
wave 7: D-3c (data-processing-service)
wave 8: R-RUN (data-processing-service)
wave 9: R-GATE (data-processing-service), R-REFETCH (data-processing-service)
wave 10: W-1 (bond-screener-web)
wave 11: W-2a (bond-screener-web), W-2b (bond-screener-web)
wave 12: W-3 (bond-screener-web)
wave 13: D-5 (data-processing-service)
```

## PRs

| Task | Branch | PR | State |
|---|---|---|---|
| W-1 | `feat/bond-page-data-resync` | [#60](https://github.com/maverickuser/bond-screener-web/pull/60) | merged (ffe32da) |
| W-2a | `feat/bond-page-data-bond-page` | [#61](https://github.com/maverickuser/bond-screener-web/pull/61) | merged (202ba6f) |
| W-2b | `feat/bond-page-data-list-filters` | [#62](https://github.com/maverickuser/bond-screener-web/pull/62) | merged (0b7ce77) |
| W-3 | `feat/bond-page-data-previous-next` | [#64](https://github.com/maverickuser/bond-screener-web/pull/64) | in review |

## Progress log

- 2026-12-20: G1 approved; design written in `docs/bond-page-data` (W-0), committed 2026-12-22.
- 2026-12-21: critic round 1 and the owner's answers applied (filters for tax treatment and listed shares, short name on rows, the option flag and its passed wording); still uncommitted.
- 2026-12-22: G2 approved. Committed and rebased onto `main` at `abce7c9`, after decision 0017 (yield) merged: the holds on the lead plan's D-1, D-4a and D-4b and on W-1 are lifted; decision 0018 is the next free number; the OpenAPI copy is at 1.8.0, so W-1 here goes to 1.9.0.
- 2026-12-22: task DAG written in the lead plan (W-2 split into W-2a and W-2b); G3 pending.
- 2026-12-22: task DAG revised after G3 critique round 1 (C10, C12; stored-preferences rule added).
- 2026-12-22: G3 approved by the owner. Rebased onto `main` after web PR #56 (`bs-prefs` v2) merged.
- 2026-12-24: W-1 implemented. The copy is data-processing-service's `7f96a61` (read OpenAPI 1.9.0), not its current `origin/main`, which has 1.10.0 (the yield-price-basis resync's). Live list, facets, details and position calls through `bonds.kagent.app` answered with the 1.9.0 properties.
- 2026-12-24: W-1 merged. W-2a implemented: `bondFields.ts`, the bond page's data rows, bond name and option flags. The row detail's two placeholders stay until W-2b.
- 2026-12-24: W-2b implemented on `feat/bond-page-data-list-filters`, in parallel with W-2a: the industry filter, the tax treatment and listed-shares chips, the industry line, the row detail's four fields, the search label. I-WEB-24's list assertions are in `tests/e2e/bond-page-data.spec.ts`; beside W-2a's bond page assertions. Rebased onto `main` after W-2a merged (202ba6f); `bondFields.ts` takes its two texts from `domain/labels.ts`. In review as [#62](https://github.com/maverickuser/bond-screener-web/pull/62).
- 2026-12-24: W-3 implemented on `feat/bond-page-data-previous-next`, on top of W-2b (#62): the list context in the bond page URL, the position call, Previous and Next, and "← All bonds" with the list's query. U-WEB-43 to U-WEB-45, I-WEB-25, and I-WEB-26 in `tests/e2e/bond-page.spec.ts` (the spec the iPhone profile runs). This closes the plan.
