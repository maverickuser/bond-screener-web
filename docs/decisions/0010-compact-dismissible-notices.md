# 0010 — Compact, dismissible notices and a two-row results header

Date: 2026-12-18
Status: accepted

## Context

The owner found the top of the screener too tall. Above the first row it stacked seven parts: the stale banner, the start note, the search box, the presets, the match summary, the toolbar, and the table header. The two notices were full-width boxes with 9 px padding and long sentences, and neither could be closed, so a returning visitor saw the same two paragraphs on every visit.

The owner asked for the notices to be compact and readable, closable, and in line with the guidance of recognised UX sources. The design follows:

- **Nielsen's heuristics** ("aesthetic and minimalist design"; "user control and freedom"). Every extra unit of information competes with the relevant ones, and people need a clear way out of what they don't want.
- **NN/g on banners and progressive disclosure.** Show the essential line, let a person dismiss what they have read, and don't bring back a dismissed message unless something new needs saying.
- **The inline notification patterns** of IBM Carbon, Shopify Polaris, Atlassian and Material: one line, a tone colour, the message first, and a close (×) button at the end.
- **WCAG 2.2.** Targets at least 24 × 24 CSS px (2.5.8). Every control has an accessible name (4.1.2). Focus is never lost when content is removed (2.4.3).

## Decision

- **Notices.** A shared `Notice` component (`components/Notice.tsx`):
  - A `role="note"` box named by its `label`, holding one paragraph of 14 px text at 1.4 line height, with 4 px vertical padding.
  - A 28 px close button named "Dismiss <label>", whose × is a hidden SVG.
  - Closing it calls `onDismiss` and moves focus to the next notice's close button, or else to the search box.
  - The close button paints no background, so its notice's checked text pair is the one read; hover draws a 1 px inset outline.
- **Stale banner.** It is named "Data age" and reads, in one sentence, "Prices as of D MMM YYYY, the latest trade on record (N days ago)." Closing it stores that latest trade date (`staleDismissedFor` in `bs-prefs`). It stays hidden for that date only, so data that goes stale at a later date shows it again: a dismissal never hides a newer warning.
- **Start note.** It is named "Tip" and reads "**Start with 1 bond.** Most bonds listed here can be bought one at a time on the exchange." Closing it stores `startNoteDismissed: true`, and it does not come back.
- **Results header.** Two wrapping rows:
  - the search box (growing to 26 rem) beside the presets;
  - the match summary (14 px) beside the toolbar, spread apart.

  App passes the toolbar to `ResultsHeader` as `options`; `ScreenerLayout`'s `toolbar` slot becomes optional.
- **Controls.** Toolbar, preset and Filters buttons, the search box and selects use 14 px text in 34 px boxes, the dense size of Material and Airbnb's controls. Decision 0009's 16 px minimum for text fields now applies on touch screens (`pointer: coarse`), where it prevents iOS's zoom on focus.

## Consequences

- On a 1280 × 640 window, the first row moves up by about 100 px. On an iPhone, the content above the first card is about 220 px shorter, and with both notices closed, about 330 px.
- The page can hold two `role="note"` elements, each with its own name.
- `Preferences` gains `startNoteDismissed` and `staleDismissedFor`. A stored date that is not `YYYY-MM-DD` is ignored.
- U-WEB-10, U-WEB-20 and I-WEB-08 change, U-WEB-27 is new, and LLD 3.3 and 4.2 record the change. No API, contract or computed value changes.
