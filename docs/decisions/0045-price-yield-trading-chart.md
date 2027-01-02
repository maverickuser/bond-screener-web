# 0045 — One price, yield and trading chart, drawn from the API's values

Date: 2027-01-01
Status: accepted (replaces the chart of [0007](0007-liquidity-chart.md); keeps the dialog of [0015](0015-prototype-list-and-bond-page-controls.md) and the custom dates and range of [0016](0016-chart-dates-and-volume-range.md))

## Context

The Trading section showed volume bars beside a table of traded quantity by period, without price or yield. The owner approved a design with four tiles and three panes on shared market days. data-processing-service sends it as `chart` on the volume series (its decision 0045, read OpenAPI 1.18.0).

## Decision

- One `TradingChart` component on the bond page and in the list dialog, drawn with SVG and HTML from `chart`. No charting library and no arithmetic: API percentages are written into `viewBox` coordinates and CSS positions.
- Periods 1W, 1M, 3M (default) and 6M with daily bars. The 12-month choice, weekly and monthly bars, the traded-by-period table, the usual-range band and the statistics sentence are removed.
- Custom dates and the size filter sit under "More filters". The filter only outlines bars and states a count.
- "Show as a table" stays, with price, YTM, trades and turnover.
- A day is selected by pointer, press or keyboard; focus moves between sibling columns, so no index or pixel arithmetic is needed.
- `src/domain/tradingChart*.ts` bans arithmetic by lint with the arithmetic selectors of `yield*.ts`, not its ban on reading `value`.
- Day labels are 12 px (`--text-xs`) in two rows on screens over 790 px, where two dates of a row keep 4 px between them, and in one below; the three top volume labels sit on three lines. No new type size.
- Tick labels sit inside the plot, not in a column beside it, so a price such as ₹10,12,345.67 needs no width of its own. They stay at the left edge: at the right they would cover the latest price. From ₹1 lakh they leave out the paise. That choice of digits compares a price with ₹1 lakh, and a yield change is shown in percentage points by moving its decimal point: both are formatting, allowed in `format` only. The typical day is written in the volume pane's title; the cap is not shown.
- A touch press releases its pointer capture, so dragging across days selects them.

## Consequences

- LLD sections 2.1, 3.1, 4.2 and 5; test cases U-WEB-68 to U-WEB-75 and I-WEB-38 to I-WEB-40. The old chart goes in two steps of the [plan](../plans/completed/bond-trading-chart.md). W-3, which switches the page and dialog, removes I-WEB-17 and I-WEB-21 (`tests/e2e/liquidity.spec.ts`) with the spec's entry in `playwright.config.ts`, and the `.liquidity-statistics` expectations of I-WEB-19 and I-WEB-20 (`tests/e2e/derived-values.spec.ts`). It also removes the period table expectations of I-WEB-16 (`tests/e2e/bond-page.spec.ts`) and U-WEB-25 (`src/components/BondPage.test.tsx`), and I-WEB-40 takes over the dialog checks of `liquidity.spec.ts`. W-4, which deletes the old code, removes the parts of U-WEB-26, U-WEB-31 and U-WEB-35 about the old chart, the `liquidityText` cases of `src/domain/derivedValues.test.ts` and the liquidity chart block of `scripts/styles.test.mjs`, which the new chart's style checks replace.
- The site needs read OpenAPI 1.18.0 deployed first; it rolls back before the service does.
- No new dependency; JavaScript stays within 200 KB gzipped.
