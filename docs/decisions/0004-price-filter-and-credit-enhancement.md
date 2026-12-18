# 0004 — Filter by price and by credit enhancement

Date: 2026-12-18
Status: accepted

## Context

The prototype filters by the price of one bond on a log-scale slider and lets the reader keep only bonds whose rating rests on credit enhancement (gap analysis items A3 and A6). data-processing-service added both to its read API in OpenAPI 1.2.0 (its decision 0013): the parameters `priceMin`, `priceMax` and `creditEnhanced`, the bond field `creditEnhanced`, and the facets `priceHistogram` (17 bins on a 1–2–5 rupee scale) and `creditEnhancedCount`. The owner asked that the browser compute nothing and only render what the API returns.

## Decision

- The read OpenAPI copy moves to 1.2.0 and the generated and view types follow it.
- **Price.** The rail gains a "Price" section. Each end has a text box and, once facets have loaded, a slider whose stops are the lower edges of the facets' price bins, as sent; past the last edge the maximum is open. The site holds no price scale of its own. Typed prices are sent as the API accepts them (at most 10 whole digits and 2 decimals), without trailing decimal zeros, so equal screens keep one URL. A crossed pair is swapped, other text discarded. The price histogram's bars are not drawn, because their heights would have to be scaled in the browser.
- **Credit enhancement.** "More filters" gains the checkbox "Only bonds with credit enhancement (CE or SO rating)", with the facets' `creditEnhancedCount` and an info button. Row detail gains a "Credit enhancement" field from the bond's `creditEnhanced`.
- Both are URL parameters, active tags and part of Clear all. Neither gives an empty-state suggestion, because the count would have to be added up in the browser.

## Consequences

- LLD sections 3.1 (filters, canonical defaults) and 4.2 (rail, price filter, flags, row detail) change.
- Every Playwright fixture gains the fields 1.2.0 requires.
- New tests: U-WEB-24 (price text and range, tags, URL, the price filter and rail wiring). I-WEB-03 gains the price slider, the price text box and the credit enhancement checkbox. U-WEB-14, U-WEB-15 and U-WEB-18 change with the new detail field, topic and info button.
- The client still computes no money or rate value: it compares and rewrites price texts and formats what the API sends.
