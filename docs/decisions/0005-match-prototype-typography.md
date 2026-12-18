# 0005 — Match the reference prototype's typography and cell layout

Date: 2026-12-18
Status: accepted

## Context

Side by side, the live site and the Bond Screener prototype did not match in type size or density. The site showed a 30 px bold title, 15 px cells, headers on a grey band, every border in the dark `--border` grey, and each two-part cell on one line joined by " · " ("9.4% · Pays yearly"). Rows named agencies as the API sends them ("CRISIL RATINGS LIMITED", "CARE Ratings Limited"), while the filter chips used the short labels ("CRISIL"). The prototype uses a 22 px title, 14 px cells with a 12 px muted second line, bold issuer names, right-aligned numbers, light dividers, a grey filter panel and short agency names. Its font, "Inter Tight", is not loaded by the prototype and falls back to the system font, so the site keeps its self-hosted Inter.

## Decision

- **Two-line cells.** `bondCellParts(column, bond, asOfDate)` (`domain/cells.ts`) gives a cell's main value and its second line. The table shows the second line under the main value in a muted 12 px `cell-sub` span. The " · " between them stays in a visually hidden span, so `bondCellText`, what screen readers read and the card fields are unchanged. The rating pill puts its agency on the second line the same way. Compact rows hide the second lines and the ISIN.
- **Short agency names.** `agencyText` returns the group label (`CRISIL`, `ICRA`, `India Ratings`, `CARE`) for the four known agencies, the name as sent for `OTHER`, else "Others". It is used in rows, cards, the detail's ratings table and the default notes.
- **Type and spacing.** Title 22 px semibold; cells 14 px with 12 px × 10 px padding; headers 12 px muted, with no background; numeric columns (coupon, price, volume, income) right-aligned; issuer names semibold; rating pill 13 px; banners 14 px with 8 px corners and no left rule; toolbar and preset buttons at least 34 px, search box 40 px; rail headings 14 px, chip and range legends 12 px muted.
- **Rules and panel.** A new `--line` token (`#dfe2e7` light, `#303843` dark) draws table rules, rail dividers and the footer rule. These lines identify no control, so they need no 3:1 contrast. Controls keep `--border`, now `#858b96` in the light palette (3.4:1 on `--bg`, 3.1:1 on `--surface`), lighter than before but still AA. The rail column is a sticky `--surface` panel with 12 px corners.

## Consequences

- LLD 3.1 (`cells`) and 4.2 (Rating pill, component styles) change with this record.
- U-WEB-14, U-WEB-20 and U-WEB-23 change: short agency labels, `bondCellParts`, and `.rail-column` replaces `.results thead th` in the painted-background list.
- No API, contract or behaviour change; the client still computes nothing.
