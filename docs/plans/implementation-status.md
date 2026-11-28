# Implementation status

Factual record of what is built, verified and deployed against the [bond screener plan](active/bond-screener-webapp.md). Update it in every PR.

Rules: a PR link is added only when the PR exists. `State` is one of `not started`, `committed`, `in review`, `merged`. `Verified checks` lists what actually ran and passed, and where. Planned or mocked work is never marked deployed or live-tested.

Last updated: 2026-11-28. Nothing is deployed.

| Task | Stack | Branch | State | PR link | Verified checks | Notes |
|---|---|---|---|---|---|---|
| W1 | SW1 | `docs/bond-screener-web-design` | in review | [#1](https://github.com/maverickuser/bond-screener-web/pull/1) | Documentation only | LLD, decisions 0001 and 0002, testing strategy, tech debt, plan |
| W2 | SW1 | `feat/bond-screener-webapp-bootstrap` | committed | — | Local, Node 26.13.1: `npm ci`, `make fmt` (clean tree), `make lint`, `make test-unit`, `make coverage-check` (9/9 lines), `make build`, `make check`. The four stub targets fail with exit status 1 as intended. No CI run yet | U-WEB-16 (36 cases in `scripts/module_rules.test.mjs`, also checked by planting a bad file in `src/` and by removing a rule). Toolchain pins, Makefile, ESLint module and global-owner rules, coverage gate, `ci.yml`, PR template, AGENTS.md, placeholder app shell. `check-docs`, `check-contracts`, `check-infra` and `test-integration` are failing stubs until W3, W12b, W14 and W16; the JS budget arrives in W18 |
