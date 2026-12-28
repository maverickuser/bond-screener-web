# 0044 — Send access logs to HyperDX

Date: 2026-12-28
Status: accepted

## Context

The owner wants the website's logs searchable in HyperDX with the backend's (data-processing-service decision 0044). The site had no access logging, because it would record IP addresses.

## Decision

- CloudFront standard logging v2 writes JSON to the `bond-screener-web-access` log group in us-east-1, kept 30 days. A group in ap-south-1 was tried first: AWS refuses cross-region delivery to CloudWatch Logs.
- The fields are named one by one. The viewer's address and port, `x-forwarded-for` and cookies are not among them, so they never reach AWS logs or HyperDX.
- The query string, referrer and user agent are logged. A search typed on the site is in the query string.
- data-processing-service's forwarder subscribes the group, after this repository has created it.

## Consequences

- Requests cannot be grouped by viewer.
- HyperDX, a third party, holds the query strings and user agents.
- The deploy role needs `cloudfront:AllowVendedLogDeliveryForResource`.
