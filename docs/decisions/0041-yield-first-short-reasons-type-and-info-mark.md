# 0041 — Yield after the bond name, a few words under "Not applicable", type scale and info mark

Date: 2026-12-27
Status: accepted (owner's choice of four changes from a design review of the live site). Amends 0009 and 0013 (type), and 0021, 0022 and 0039 (mark and reason).

## Context

The yield, the figure readers compare, sat sixth in the list. "Not applicable" gave no reason without a click. Money showed as many decimals as sent. The "i" button took its own line and its popover opened at the foot of the window with title and text run together.

## Decision

- **Column order.** YTM follows Bond, in the table and on cards, with a larger semibold figure; "Not applicable" stays muted. Saved column choices keep what they chose and take the new order.
- **Short reason.** Under "Not applicable" (list, cards, bond page key figure) stand a few words chosen by the reason code (`YIELD_SHORT_REASONS`). The API words one code from several causes, a perpetual bond among them, so a label claims only what holds for all of them. The full sentence stays in the popover.
- **Type.** Five sizes (12, 14, 16, 20, 24 px) and three weights (400, 500 for column headers, 600). Inter 4.1 Medium is self-hosted like the other faces. Figures use tabular digits.
- **Money.** Two decimals, `en-IN` grouping, rounded for display when the API sends more. Face values and the reader's price bounds show no decimals when whole. Rates and counts are unchanged. Sentences the API words are shown as sent.
- **Info mark.** A 16 px outline glyph in the line, with a 28 px target (44 px under `pointer: coarse`) that adds no height. The popover is `position: fixed` beside the button, flipped and kept inside the viewport by measuring it; at 40rem or narrower it is a bottom sheet. Every mark behaves so.

## Consequences

LLD 3.1, 4.2 and 6; tests U-WEB-59, U-WEB-60 and I-WEB-33, with U-WEB-12, U-WEB-20 and others updated. No API change. Rollback: revert the site.
