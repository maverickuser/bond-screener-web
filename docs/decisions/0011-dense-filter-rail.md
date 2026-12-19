# 0011 — A dense filter rail with one heading size

Date: 2026-12-18
Status: accepted

## Context

The owner found the filter rail's text too large, and the rail looked apart from the rest of the page. Measured in Chromium on the live site at 1280 px, almost everything in the 280 px rail was 14 px:
- the section headings ("Credit rating", 14 px semibold);
- the chips (14 px in 32 px pills);
- the helper notes ("A bond rated by several agencies…", "126 bonds have no coupon on record.");
- the range summaries and the inputs.

With no size difference, nothing leads. The "Issuers" legend had no rule and showed at 16 px, larger than its own section heading. Issuer names were centred pills that wrapped onto two lines. Dense side panels, such as Airbnb's filter panel and the sidebars of Linear and Stripe's dashboards, use one size step for headings, the next one down for options and notes, and left-aligned lists for long option sets.

## Decision

- **One heading size.** Section headings stay 14 px semibold and are the largest text in the rail.
- **Options and notes at 12 px.** Chips, range and text inputs, the matured-bonds checkbox, legends (the Issuers legend included), and the notes and summaries are 12 px. Notes and summaries are muted, at 1.4 line height.
- **Lighter controls.**
  - Chips are at least 28 px tall, padded 4 × 10 px.
  - Rail inputs are 28 px tall.
  - Range boxes are 4.5 rem wide, and the price boxes 6.25 rem.
  - Info buttons are 20 px. They are spaced so a 24 px circle around each one touches no other target (WCAG 2.2, 2.5.8).
- **Issuers as a list.** One left-aligned row each, with 6 px corners. The name wraps, and the count sits at the right. The issuer search box is full width.
- **Touch screens.** Under `pointer: coarse`, rail chips stay 14 px, and rail inputs 16 px in 36 px boxes. This keeps phone targets comfortable and stops iOS zooming on focus.

## Consequences

- CSS only; no markup, behaviour, API or contract change.
- U-WEB-20 checks the rail's sizes, the issuer list and the touch-screen rules. LLD 4.2 records the rail's density.
