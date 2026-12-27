# 0043 — A compact top, compact phone rows, a one-sentence bond page and readable issuer names

Date: 2026-12-27
Status: accepted (owner approved six changes from a second design review). Amends 0003 and 0010 (notices and toolbar), 0011 (rail), 0012 (stale banner wording), 0013 (bond page order) and 0041 (cards and info mark).

## Context

On a phone the first bond started below about 580 px of controls and each card filled most of a screen. The bond page opened on figures rather than on what a buyer pays and gets. Issuer names arrived in capitals. Neighbouring info marks had overlapping touch targets.

## Decision

- **Phone rows.** At 700 px or less a bond is a compact row: name; rating, coupon and frequency; price, maturity date and time left; other chosen columns as labelled lines; the yield, or "Not applicable" with its short reason, at the right. A tap on the row or its name opens the detail.
- **Top.** Title, search and the glossary button share a line; the two notices share the next. The stale banner reads "Prices as of 18 Dec 2026 (9 days ago)." and the start note "Start with 1 bond. Most can be bought one at a time." On narrow screens the Filters button sits beside the search; at 700 px or less "Group by issuer", "Compact rows", "Columns" and the traded-volume period sit behind "View" ("Hide filters" is left out: there is no rail to hide).
- **Bond page.** It leads with "Pay about {youPay} for {bonds} and receive {youReceive} by {month year of redemptionDate}.", from the API's values as sent, with the price-age line. The sentence is left out when a value is `null`.
- **When sums are stated.** What is received and earned (the lead sentence, "Total you receive", "You earn" and the matching "In plain words" sentences, on the bond page and in a row) is stated only when the bond has not matured, has no default on record and no mismatched schedule, and its headline yield is available or missing only for `TOO_CLOSE_TO_MATURITY` or `PRICE_BASIS_UNKNOWN`. Any other reason, an unknown one included, hides them: a bond with incomplete payments must not read as if its total were known. A total the API sent as `null` is still explained. This replaces 0021's caveat on a mismatched schedule; the payments table stays as scheduled. Then the key figures, Cash flows (with "In plain words"), Bond details, How to buy, Ratings, Collateral, Trading and Other bonds. Bond details shows issuer, coupon, issue and maturity dates, ISIN, security and outstanding face value; "Show all details" shows the rest.
- **Maturity.** "Time to maturity" starts open with "Up to 1 year", "1–3 years", "3–5 years" and "5 years or more", which set the existing range parameters. Where there is a pointer, a chip's count shows on hover and focus; it stays in the accessible name, and touch screens show every count.
- **Issuer names.** `domain/issuerNames.ts` lists each API name with the name shown. "Limited" is dropped, "Private Limited" reads "Pvt Ltd", acronyms stay capitals, and no two issuers share a label. Search, sort, filters and URLs use the API's names; an unlisted name is shown as sent.
- **Info marks.** Touch targets have no side margin, so they never overlap; an open popover closes when its button scrolls out of view.

## Consequences

LLD 3.1 and 4.2; tests U-WEB-62 to U-WEB-67 and I-WEB-34 to I-WEB-37. No API change; no browser arithmetic. A new issuer shows in capitals until it is added to the list. Rollback: revert the site.
