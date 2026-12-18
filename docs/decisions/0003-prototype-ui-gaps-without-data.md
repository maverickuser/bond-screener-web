# 0003 — Add the reference prototype's UI that needs no new data

Date: 2026-12-18
Status: accepted

## Context

A comparison of the live site with the Bond Screener prototype found six gaps that need no new data, API field or contract change (U1 to U6 of the gap analysis). The owner chose to build these before any gap that needs data. Every gap that needs data is left for later: YTM, the price filter, the bond details page, cash flows, industry and the other "needs data" entries.

## Decision

- **Glossary (U1).** The header shows "New to bonds? Learn the terms" beside the title. It opens a modal dialog, "Bond terms in plain words", with the rest of the page inert as for the filter drawer, with twelve of the prototype's terms. Principal reads face value, and bonds traded reads traded volume, as in the info buttons. The prototype's YTM term is left out (AC-7, AC-8).
- **Start note and footer (U2).** Under the stale banner, a note says "You can start with a single bond." and that the minimum on the exchange is 1 bond, with a few exceptions. The footer keeps "Not investment advice." and its note now also covers rating opinions, risk of loss, current prices, offer documents and a SEBI-registered adviser. It still names no data source and has no yield wording (AC-20).
- **How to buy (U3).** The row detail starts with a "How to buy" card: buy on the exchange through a broker; the ISIN with a Copy ISIN button; a minimum of 1 bond at about its last traded price and date, as sent; place a limit order; and, for a face value of ₹10 lakh or more or a subordinated bond, a note that the bond may have a higher minimum or restricted buyers. The clipboard is an injected dependency (`AppDeps.copyText`). The card's price-age and thin-trading warnings need derived data and are not part of this decision.
- **Rating pill (U4).** The rating cell of rows and cards shows the notch in a pill tinted by the API's grade: AAA, AA, A, BBB, below BBB and default (one band), and unrated. The palette gains `--grade-*` and `--info-bg` tokens, each checked for AA contrast with `--text` in both themes.
- **Search placeholder (U6).** The search box reads "Search issuer, ISIN or BSE code", which is what the API searches. "Bond name" returns when the API stores one.
- **Data age (U5) is not changed.** The stale banner still shows only past 7 days (AC-14), because always showing the age is a product decision, not a UI gap.

## Consequences

- LLD section 4.2 gains the Glossary, Start note, Rating pill and How to buy entries, and its Footer and Search box entries change. The Not-in-v1 list in section 1 is unchanged.
- The modal focus trap moves to `components/focusTrap.ts`, shared by the filter drawer and the glossary.
- New tests: U-WEB-21 (How to buy), U-WEB-22 (glossary), U-WEB-23 (rating pill) and I-WEB-15 (glossary modal, start note, pills and How to buy in the built page, axe in both themes). The footer cases of U-WEB-20 and I-WEB-11, and the I-WEB-06 card case, change with the copy.
- The client still computes no money or rate value. The restricted note compares the face value the API sends with a fixed ₹10 lakh threshold and does no arithmetic on it.
