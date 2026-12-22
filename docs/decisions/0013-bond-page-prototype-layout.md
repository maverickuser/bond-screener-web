# 0013 — Lay the bond page out like the reference prototype

Date: 2026-12-19
Status: accepted (the owner asked for it, choosing look and layout only); leaving YTM out is superseded by [0017](0017-render-bond-yield.md) and leaving Previous/Next out by [0018](0018-bond-page-data-and-previous-next.md)

## Context

The bond page (decision 0006) did not look like the reference prototype's bond page: plain section links, every section open in one long flow, and different sizes.

## Decision

Take the prototype's layout and sizes, using only what the API already sends.

- A 980 px reading column. A sticky bar with "← All bonds", the issuer's name and a tab per section; the tab of the section under the bar is marked.
- The name as the page's large heading, then the ISIN, BSE code, security and rating.
- Four key figures: rating, coupon, maturity and price with face value. The prototype's first figure is YTM, which the site has no data for.
- "In plain words" moves from under the payments to under the key figures. Its sentences still follow the number of bonds typed in Cash flows. The purchase rows stay under the payments.
- How to buy, the ratings, Bond details and Trading are cards. Cash flows (open), Security and collateral and the issuer's bonds (both closed) are accordions. The Overview section is gone: its four fields lead Bond details.
- Four sizes join the scale of decision 0009, used by the bond page: 13 px (tabs, field labels), 15 px (body; 16 px on phones), 20 px (key figures) and 24 px (name).

Left out, because the API sends no data for them: YTM, strengths and risks, payment track record, about the issuer, documents, and Previous/Next through the result list.

## Consequences

LLD 4.2 and U-WEB-25, I-WEB-16 and U-WEB-20 change. No API, contract or infrastructure change.
