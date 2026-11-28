# 0001 — A static React thin client on S3 and CloudFront

Date: 2026-11-28
Status: accepted (G2 approved 2026-11-28)

## Context

The owner approved, at G1 on 2026-11-28, a public bond screener at `bonds.kagent.app` modelled on a reference design (requirement in data-processing-service). All screening must be answered by data-processing-service's new screener endpoints; the client must never filter locally. The site is public, unauthenticated, and must not carry third-party scripts, analytics, or PII.

## Decision

- A single-page app in React and TypeScript, built by Vite into static files. Runtime dependencies are React and React DOM only; no router, state, or UI library.
- The client is thin: it encodes filters in the URL with the API's own parameter names, sends at most two `GET` calls per filter change after a 250 ms debounce, and renders the responses. It never filters, sorts, counts, or computes money values.
- Requests are same-origin `GET`s to relative `/v1/screener/...` paths (revised at G2 review). The distribution forwards them to `processing.kagent.app` with a secret origin header, which data-processing-service requires, and caches each `200` for 60 s, keyed on the full query string; `403` and `5xx` are not cached. The client sends canonical query strings, sorted keys and sorted, de-duplicated values, so equal views share a cache entry. There is no CORS, and the CSP's `connect-src` is `'self'`.
- Retries: only `429` and `503`, up to 3 times with full jitter on 1 s, 2 s, 4 s, plus one retry on a network error; everything else shows an error with Retry.
- No AWS WAF in v1 (pilot, owner decision at G2 review). It is deferred as tech debt, to be added later as one web ACL on this distribution.
- Hosting: a private S3 bucket read only by one CloudFront distribution through origin access control (the distribution also has the `/v1/screener/*` behaviour above); an ACM certificate in us-east-1; Route 53 A and AAAA aliases for `bonds.kagent.app` in the existing `kagent.app` zone, which this repository never manages; a strict CSP and security headers from a CloudFront response-headers policy; content-hashed assets cached immutably and `index.html` with `no-cache`.
- One Terraform root, `infra/application`, since the bucket holds only rebuildable output. A CloudFront 5xx-rate alarm notifies a topic with no subscriber until `alert_email` is set.

## Consequences

- The LLD sections 2–9 specify the modules, behaviour, contract consumption, security headers, budgets, Terraform, and workflows.
- The read OpenAPI of data-processing-service is copied byte for byte with provenance; types and test fixtures are checked against it.
- The origin secret is read from data-processing-service's SSM parameter at deploy time and lands in this repository's Terraform state (accepted). Data-processing-service creates it before this repository's infrastructure PR merges.
- The site cannot measure real-user performance (no analytics); FCP is checked in the lab.
- Tests: U-WEB-01 to U-WEB-18 and U-WEB-20, C-WEB-01, C-WEB-02, I-WEB-01 to I-WEB-14, I-INF-01 to I-INF-05.
