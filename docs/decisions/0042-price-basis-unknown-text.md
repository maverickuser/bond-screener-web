# 0042 — Text for "price basis unknown"

Date: 2026-12-27
Status: proposed. Extends 0041 (few words under "Not applicable").

## Context

data-processing-service is adding the yield reason `PRICE_BASIS_UNKNOWN`, with its own `noYieldReason` sentence, for a price that may or may not include the interest built up since the last payment. It is in no read OpenAPI on that service's `main` yet.

## Decision

- Few words: "Price may include interest". Detail row text: "We cannot tell whether this price includes the interest built up since the last payment, so no yield is shown." The popover keeps the API's sentence.
- The `ytm` info topic ends with: "When we cannot tell whether the price already includes that interest, we assume it does not. But if that gives a yield more than 3 percentage points below the coupon, and assuming it does gives one more than 3 points above the coupon, we show no yield." The live text did not yet carry the price-basis sentence of 0019, so it is added here; the LLD's 0019 text gains the same exception.
- The site ships first. The code is listed in `PENDING_YIELD_REASONS` (`src/domain/enums.ts`), not `YIELD_REASONS`, which must equal the generated `ScreenerYieldReason`. The copy and the generated types are not edited by hand.

## Consequences

LLD 4.2; test U-WEB-61, U-WEB-36 and U-WEB-60 extended. A later resync moves the code to `YIELD_REASONS`. Until the service sends it nothing changes on screen. Until the service's rule deploys, the topic's last sentence describes a rule not yet applied. Rollback: revert the site.
