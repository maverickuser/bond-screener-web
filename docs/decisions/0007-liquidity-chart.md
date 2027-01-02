# 0007 — The bond page's liquidity chart

Date: 2026-12-18
Status: accepted; the chart is replaced by [0045](0045-price-yield-trading-chart.md) (approved 2027-01-02), whose plan's W-3 took it off the site

## Context

The prototype charts a bond's traded volume over time, with its issuer's bonds as an alternative, so a reader can judge how easily the bond changes hands (gap analysis A8). The screener has no series: the bond page's Trading table gives four totals. data-processing-service now answers `GET /v1/screener/bonds/{isin}/volumes` (read OpenAPI 1.4.0, DPS decision 0015): a bond's, or its issuer's, BSE units per market day, week or month over 1 week to 12 months. Each bar comes with its height in percent of the tallest, and the series comes with its total and its usual range (25th to 75th percentile of the bars) as values and as percentages. The owner's rule is that the browser computes nothing; it only renders.

## Decision

- The read OpenAPI copy moves to 1.4.0, and `ScreenerClient` gains `getVolumes({ isin, scope, period, bucket }, signal)`, whose view types equal the generated ones (C-WEB-01). The API's defaults (`BOND`, `3M`, `DAY`) are left out of the query, as every canonical query does.
- The chart sits in the bond page's Trading section, under the table. It is asked for once the details call has answered, so an ISIN outside the universe sends one call. It starts with the bond's 3 months of daily bars.
- Three choices, each one call that aborts the call it replaces:
  - whose trading: this bond, or all N of the issuer's bonds (disabled without an issuer name);
  - over: 1, 3, 6 or 12 months;
  - bars: daily, weekly or monthly.
- Each bar is a list item whose height is the API's `heightPercent`, set as a CSS custom property, as the histogram bars already are. Its accessible name is its days and units. The usual range is drawn as two dashed lines at the API's `lowPercent` and `highPercent`, and stated in words. There is no axis arithmetic, scaling or summing in the browser: CSS places what the API sent.
- States: "Loading the chart…" before the first answer. A failure shows "The chart could not be loaded." with Try again; a series answered earlier stays on screen. "No BSE market day in this window" appears when there are no bars.

## Consequences

- LLD sections 3.2 and 4.2 change, along with the read OpenAPI copy's provenance.
- New tests: U-WEB-26 (the chart and its wiring) and I-WEB-17 (`tests/e2e/liquidity.spec.ts`, on Chromium, WebKit, Firefox and the WebKit iPhone). C-WEB-01 and C-WEB-02 cover the new type and the two `volumes` fixtures.
