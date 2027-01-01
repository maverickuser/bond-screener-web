# 0016 — Custom chart dates and a volume range

Date: 2026-12-20
Status: accepted (the owner asked for the prototype's custom dates and volume range); [0045](0045-price-yield-trading-chart.md) (approved 2027-01-02) keeps both on its new chart, where the range marks volume bars only

## Context

The prototype's chart lets a reader choose dates and a range of bonds traded per bar. The site may not filter or compare the API's values (decision 0012).

## Decision

The chart has From and To dates and "At least" and "At most" numbers, sent on Apply to the volume series as `from`, `to`, `minUnits` and `maxUnits` (data-processing-service decision 0018, read OpenAPI 1.7.0). Chosen dates replace the period, and picking a period clears them. The only comparison in the browser is between the reader's own two entries, so a reversed pair is explained without a call. The API marks each bar (`inRange`) and counts them (`range.barsInRange` of `range.barCount`): bars outside the range are outlined, their names and the table view say so, and one line states the count. The line under the chart's choices dates the window with the API's `lastDay`.

## Consequences

The site needs the 1.7.0 response, so data-processing-service deploys first and the site is rolled back first.
