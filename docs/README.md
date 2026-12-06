# Documentation map

| Document | Role | Authority |
|---|---|---|
| [specs/bond-screener-web-lld.md](specs/bond-screener-web-lld.md) | Low-level design of the site, its infrastructure and workflows | Authoritative for this repository's behaviour |
| [Lead HLD in data-processing-service](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-screener-webapp-hld.md) | Cross-repository design of the bond screener | External reference; authoritative for the cross-repository design |
| [Approved requirement in data-processing-service](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-screener-webapp/requirement.md) | Scope and acceptance criteria | External reference; authoritative for scope |
| [specs/data-processing-service-read-openapi.yaml](specs/data-processing-service-read-openapi.yaml) (1.1.0) | The read API this site consumes: a byte-for-byte copy of data-processing-service's file, with its provenance in [specs/data-processing-service-copies.md](specs/data-processing-service-copies.md) | Copy of an external document; authoritative for the API contract. Never edit it here |
| [DPS LLD sections 20.6–20.11](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/structured-file-processing-lld.md#206-screener-universe-and-derived-attributes) | Screener API behaviour: universe, filters, facets, caching, origin secret | External reference; authoritative for API behaviour |
| [Lead plan in data-processing-service](https://github.com/maverickuser/data-processing-service/blob/main/docs/plans/completed/bond-screener-webapp.md) | Gates and the cross-repository task DAG | External reference; authoritative for the task DAG and gates |
| [decisions/](decisions/README.md) | Decision records | Records why; the LLD states the current design |
| [engineering/testing-strategy.md](engineering/testing-strategy.md) | Test sizes and the required test-case catalogue | Authoritative for what must be tested |
| [plans/implementation-status.md](plans/implementation-status.md) | What is built, verified and deployed | Factual record |
| [plans/active/](plans/active/README.md) | Multi-PR plans in progress | Authoritative for the order and scope of that change |
| [plans/completed/bond-screener-webapp.md](plans/completed/bond-screener-webapp.md) | The bond screener plan, completed in W19 | History |
| [plans/tech-debt.md](plans/tech-debt.md) | Known gaps | Factual record |

The repository's entry point for agents is [AGENTS.md](../AGENTS.md), added with the bootstrap PR. Not yet written: the context specification, the TypeScript standards, the PR review policy and the context-management rules (listed in [tech debt](plans/tech-debt.md)).
