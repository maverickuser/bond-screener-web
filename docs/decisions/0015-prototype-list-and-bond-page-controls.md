# 0015 — The prototype's remaining web-only controls

Date: 2026-12-20
Status: accepted (the owner asked for the fixes)

## Context

The gap analysis listed controls the prototype has and the site lacked that need no API change.

## Decision

- **List.** Filter sections open and close and show how many values are chosen in them; Credit rating, Price and Issuer start open, and any section with a choice. Search sits beside the title, with the notices under it, across the page. A table row has an arrow and, when open, a blue side bar. A bond's traded-volume figure opens its liquidity chart in a modal dialog without opening the row.
- **Bond page.** "Matures" shows the time left as the API sends it. The number of bonds has − and + buttons. How to buy says how many bonds traded in the month (the API's 1-month figure) and links to Trading. The issuer's bonds are a table (matures, coupon, price, traded in 1 month) with the API's total for all of them.
- **Chart.** The bars can also be read as a table.

## Consequences

No new API call shape and no browser arithmetic. A group row of several bonds has no chart link, because it names no ISIN. Custom chart dates and a chosen volume range need the API and are not built.
