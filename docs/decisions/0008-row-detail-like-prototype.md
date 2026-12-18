# 0008 — Make the row detail match the reference design's row expansion

Date: 2026-12-18
Status: accepted

## Context

The reference prototype's row expansion shows the bond's facts, a closed "Cash flow" section ("Every payment until maturity") with a number-of-bonds box between − and + buttons, every agency's current rating, and a "View full details →" button to the bond's page. Its "How to buy" card is on the bond's page only. The site's row detail instead started with an "Open the bond page: cash flows, trading and collateral" link and the How to buy card (decision 0003), and had no cash flows.

The prototype's cash-flow table also shows "Today, you pay about" and "You get back less than you paid, by". Both multiply the last price by the number of bonds in the browser. The site computes no money value (LLD 1), and the details API sends no such amount, so they are left out. Where the API has a payment date but no amount, the prototype shows ₹0; the site shows "Not on record", as sent.

## Decision

- **Row detail order.** In a row, `BondDetail` shows the fields, then the Cash flow section, then every agency's current rating, and ends with a "View full details →" link styled as a button (`bondHref`). It has no How to buy card. On the bond page (`pageLink={false}`) it starts with How to buy and has neither the link nor the row's Cash flow section, since the page has its own Cash flows section.
- **Row Cash flow.** `RowCashFlow` (`components/RowCashFlow.tsx`) is a closed `details` disclosure. Opening it calls `onOpen`. The number-of-bonds box sits between − and + buttons, which step it with the input's own `stepDown` and `stepUp` (no arithmetic in the site's code). It shows the payments and "Total you receive" from `cashFlows` as the API sent them for that number of bonds, a loading line, or the error with Try again. `RowCashFlowLoader` (`app/RowCashFlowLoader.tsx`) sends nothing until the section is first opened, then makes the bond page's details call (`getBondDetail`) with the number of bonds once it is a whole number from 1 to 10,000, 300 ms after the last change, aborting the call it replaces. App passes it to `ResultsTable` as `renderCashFlow`, so components still call no API.

## Consequences

- LLD 4.2 (Row detail, the bond page's Overview) changes with this record.
- New tests: U-WEB-27 (row detail order, the Cash flow section and its wiring) and I-WEB-18 (the row Cash flow's calls and axe in both themes, Chromium and WebKit). U-WEB-21, I-WEB-15 and I-WEB-16 change: How to buy is checked on the bond page, and the page is opened by "View full details →".
- Opening a row still sends no call (I-WEB-06); opening its Cash flow sends one details call per number of bonds.
