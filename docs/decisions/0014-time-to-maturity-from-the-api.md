# 0014 — Show the time to maturity the API sends

Date: 2026-12-20
Status: accepted (the owner asked for the fix)

## Context

The list's Matures column counted whole calendar months in the browser, so a bond redeeming in 30 days read "0 months left". The browser does no arithmetic (decision 0012), and data-processing-service now sends `timeToMaturity` (its decision 0017, read OpenAPI 1.6.0).

## Decision

Word `timeToMaturity` as sent: "Matures today", "N days left" (under 60 days), "N months left" (under a year) or "Y.Y yrs left". "Matured" still comes from `matured`. The month counting in `domain/format.ts` is removed, which also closes that tech-debt entry.

## Consequences

LLD 3.1 changes; U-WEB tests of `format` and `cells` and the mock fixtures carry the new field. The API must be deployed before the site, which rejects a bond without the field; in a rollback, revert the site first.
