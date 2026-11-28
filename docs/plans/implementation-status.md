# Implementation status

Factual record of what is built, verified and deployed against the [bond screener plan](active/bond-screener-webapp.md). Update it in every PR.

Rules: a PR link is added only when the PR exists. `State` is one of `not started`, `committed`, `in review`, `merged`. `Verified checks` lists what actually ran and passed, and where. Planned or mocked work is never marked deployed or live-tested.

Last updated: 2026-11-29. Nothing is deployed.

| Task | Stack | Branch | State | PR link | Verified checks | Notes |
|---|---|---|---|---|---|---|
| W1 | SW1 | `docs/bond-screener-web-design` | merged | [#1](https://github.com/maverickuser/bond-screener-web/pull/1) | Documentation only; merged as 672aadb | LLD, decisions 0001 and 0002, testing strategy, tech debt, plan |
| W2 | SW1 | `feat/bond-screener-webapp-bootstrap` | in review | [#2](https://github.com/maverickuser/bond-screener-web/pull/2) | CI run 46175337363 passed on 407403b. Review round 1 fixes, local with Node 26.13.1: `npm ci`, `make fmt` (clean tree), `make lint`, `make test-unit`, `make coverage-check` (9/9 lines), `make build`, `make check`. Each of the four stub targets fails: its recipe exits 1 (make exits non-zero) | U-WEB-16 (46 cases in `scripts/module_rules.test.mjs`, also checked by planting a bad file in `src/` and by removing rules). Toolchain pins, Makefile, ESLint module and global-owner rules, coverage gate, `ci.yml`, PR template, AGENTS.md, placeholder app shell. `check-docs`, `check-contracts`, `check-infra` and `test-integration` are failing stubs until W3, W12b, W14 and W16; the JS budget arrives in W18 |
