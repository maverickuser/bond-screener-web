# Tech debt

Known gaps no current PR fixes. Add an entry when you leave something unfinished; remove it in the PR that fixes it. Confirm an entry is still open before acting on it.

| Added | Item | Why it matters | Source |
|---|---|---|---|
| 2026-11-28 | No alert recipient: `alert_email` is unset, so the CloudFront alarm topic has no subscriber. Accepted risk for the pilot (owner, G2 review 2026-11-28); no rollout step depends on it | The CloudFront 5xx alarm, this repository's only alarm, fires silently | [LLD](../specs/bond-screener-web-lld.md) sections 8 and 9.4 |
| 2026-11-28 | No per-IP rate limit: AWS WAF is deferred for the pilot (G2 review). It is one change to `infra/application`: a web ACL in us-east-1 with a per-IP rate rule scoped to `/v1/screener/*` on the existing distribution (about $6 a month plus about $0.60 per million requests, estimate) | A scraper that varies its query strings bypasses the shared cache; only data-processing-service's screener route throttles (10 per second, burst 20, per route) stop it, and then the screener answers `429` for everyone | [LLD](../specs/bond-screener-web-lld.md) section 8; [lead HLD sections 5 and 9](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/bond-screener-webapp-hld.md) |
| 2026-11-28 | Real-user performance is not measured: the site has no analytics by design, so FCP at p75 on 4G is only checked in the lab | A regression on real devices would go unnoticed | [LLD](../specs/bond-screener-web-lld.md) section 7 |
