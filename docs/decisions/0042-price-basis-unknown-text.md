# 0042 — Text for "price basis unknown"

Date: 2026-12-27
Status: proposed. Extends 0041 (few words under "Not applicable").

## Context

data-processing-service is adding the yield reason `PRICE_BASIS_UNKNOWN`, with its own `noYieldReason` sentence, for a price that may or may not include the interest built up since the last payment. It is in no read OpenAPI on that service's `main` yet.

## Decision

- Few words: "Price may include interest". Detail row text: "We cannot tell whether this price includes the interest built up since the last payment, so no yield is shown." The popover keeps the API's sentence.
- The site ships first. The code is listed in `PENDING_YIELD_REASONS` (`src/domain/enums.ts`), not `YIELD_REASONS`, which must equal the generated `ScreenerYieldReason`. The copy and the generated types are not edited by hand.

## Consequences

LLD 4.2; test U-WEB-61, U-WEB-36 and U-WEB-60 extended. A later resync moves the code to `YIELD_REASONS`. Until the service sends it nothing changes on screen. The `ytm` info topic (0019) still says "When we cannot tell, we assume it does not"; it is to be checked against the service's rule before that rule deploys. Rollback: revert the site.
