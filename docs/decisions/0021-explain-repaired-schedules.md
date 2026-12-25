# 0021 — Explain a repaired or mismatched payment schedule with an info mark

Date: 2026-12-25
Status: proposed (lead design: [schedule-repair HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/schedule-repair-hld.md), data-processing-service decision 0038; acceptance criteria AC-6 to AC-8). Follows 0017 (yield wording).

## Context

data-processing-service repairs a payment schedule where the bond's terms prove the gap, and shows no yield where the schedule differs in any other way. The owner requires each such bond to say what was changed or differs, and why, on the list and on the bond page, with corrected rows labelled, usable by mouse, keyboard, touch and screen reader. The API sends the flags, amounts and texts: `scheduleNote` on a bond (`null` or `{status, title, text}`), `repair` on a payment (`null` or `{type, publishedInterest, text}`) and the reason `SCHEDULE_DIFFERS_FROM_TERMS`.

The site's info button takes a fixed topic, and its popover is placed beside the button, so inside the horizontally scrolling results table it would be clipped.

## Decision

- **A reusable `InfoMark`** (`components/InfoMark.tsx`) takes the button's accessible name, a title and the text as props, and owns the open, close and focus behaviour of LLD 4.2 "Keyboard and semantics". `InfoButton` keeps its props and renders its topic through `InfoMark`. A later "Not applicable" label can pass its own title and text to `InfoMark`; that label is not part of this decision and is not added.
- **Placement.** `InfoMark` has two placements: `anchored` (beside the button, as `InfoButton` has today) and `panel` (`position: fixed`, centred at the foot of the window). Schedule marks use `panel`: it is not clipped by a scrolling table and needs no measuring or script positioning, on a phone or a desktop.
- **Click and keyboard, not hover.** The mark is a native `button`, so a click, a tap, Enter and Space all open it.
- **List.** A row or card whose `scheduleNote` is not `null` has a mark next to its YTM; when the YTM column is hidden, the mark is in the Bond cell instead, outside the row's disclosure button. A click or key event from a mark or its popover never opens or closes the row.
- **Bond page.** The YTM key figure shows `scheduleNote.title` with the mark, beside the existing "About Yield to maturity (YTM)" button. The Cash flows section shows the same above the payments.
- **Rows.** A payment whose `repair` is not `null` has the visible tag "Added" or "Corrected", chosen by `repair.type`, and a mark with `repair.text`. A `CORRECTED` row with a `publishedInterest` also shows "NSDL lists ₹{publishedInterest} per bond". This applies to the bond page's table and the row's Cash flow table. Every amount, total included, is shown as sent.
- **Repairs and mismatch.** The words about marked repairs are chosen by whether any payment sent has a `repair`, not by the note's `status`. A `MISMATCH` schedule adds a short caveat to the table captions, the purchase rows and the receive and compare sentences (LLD 4.2).
- **Wording.** Title and text are the API's. The site's own words are the two tags, the published-interest line, the reason's short and long text, the Cash flows caption of a repaired bond and one sentence of "In plain words" (LLD 4.2 "Schedule repair"), each chosen by an enum or a `null`.

## Consequences

- LLD 3.1, 4.2, 5 and 11; tests U-WEB-50 to U-WEB-53, I-WEB-29 and I-WEB-30, with U-WEB-36, C-WEB-01 and C-WEB-02 extended.
- Resync to read OpenAPI 1.13.0, which adds the fields. `scheduleNote` and `repair` are required by the shape checks, so the site ships only after the live API sends them, and before data-processing-service first writes a repair or the new reason.
- Rollback: the service must not remove the fields until this site's change is reverted; this site's change is not reverted while the service writes the new reason or a repair.
