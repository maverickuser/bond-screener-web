# 0006 — A bond's own page

Date: 2026-12-18
Status: accepted; its bond page URL without list state and list-free links are superseded by [0018](0018-bond-page-data-and-previous-next.md)

## Context

The prototype opens a page per bond, with a sticky bar of section links, its issue date, security cover and collateral, its trading beside its issuer's other bonds, its future payments for a chosen number of bonds, and the issuer's other bonds (gap analysis items A1, A2, A4, A5, A7 and A9). The site shows only the inline row detail. data-processing-service added `GET /v1/screener/bonds/{isin}?quantity=` in read OpenAPI 1.3.0 (its decision 0014), which works out every amount, sum and product, so the owner's rule that the browser computes nothing holds.

## Decision

- The read OpenAPI copy moves to 1.3.0, and `ScreenerClient` gains `getBondDetail({ isin, quantity }, signal)`, whose view types equal the generated ones (C-WEB-01).
- `/?bond=<ISIN>` opens the bond page instead of the screener: 12 letters or digits, read in upper case; anything else opens the screener. The page sends no screener call, so its URL module writes nothing. Links are plain links (`/?bond=…`, `/?issuer=…`, `/`), so Back and Forward and a shared link need no router.
- The row detail gains the link "Open the bond page"; the page reuses the row detail for its overview, without that link.
- Sections: Overview (issue and maturity dates, then the row detail with How to buy), Security and collateral, Trading (the four periods, this bond and all the issuer's bonds, as sent), Cash flows and Bonds from this issuer. A sticky bar holds the back link, the bond's name and figures, and the section links.
- **Number of bonds.** A number input (1 to 10,000; the browser's own stepper) sends `quantity` 300 ms after the last change once the text is a whole number in range, aborting the call it replaces; the table shows the API's `forQuantity` amounts and totals, and the per-bond total. Another text keeps the last table and explains the limit. The browser multiplies nothing.
- **Issuer's bonds.** One list call with the issuer filter, matured bonds included, by maturity: its first page is listed with this bond marked in place (removing it would be filtering rows in the browser), and a link opens the screener on the issuer filter.
- A bond outside the universe (`404`) shows "No bond with ISIN … is in the screener"; another failure shows Try again, keeping the last answer when only a new number of bonds failed.

## Consequences

- LLD sections 1, 3.2, 3.4 and 4.2 change.
- New tests: U-WEB-25 (the page's links, number check, sections, states and wiring) and I-WEB-16 (the page end to end, Back, the number of bonds, the sticky section links, not found, axe in both themes). C-WEB-01 and C-WEB-02 cover the new type and fixtures.
- The liquidity chart (gap analysis A8) follows in another change, on the API's volume series (DPS decision 0015).
