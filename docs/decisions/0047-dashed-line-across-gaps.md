# 0047 — A dashed line across days without a value

Date: 2027-01-02
Status: accepted (owner); changes how decision 0045's chart shows a gap

## Context

The price and yield lines broke at every day without a trade. Most bonds trade rarely, so the chart was loose dots and its direction was hard to see. On the live site the owner asked for the dots to be joined, with a note that no price or yield exists on those days.

## Decision

- A thin dashed line joins the days on each side of a gap. The solid line still joins only neighbouring market days with a value.
- A note under the panes explains the dashed line when one is drawn. It says "usually because the bond did not trade", since a traded day can also lack a yield.
- The browser joins the points the API already sends. The API and its contract do not change.

## Consequences

- The dots and the end marker are drawn over the price and yield labels, so a marker near the left edge can cover part of a label. The table has every figure.
- The dashed line is not data: a day without a trade still reads "No trade" when chosen, and a traded day without a yield keeps its other figures. The table shows no number for the missing value.
