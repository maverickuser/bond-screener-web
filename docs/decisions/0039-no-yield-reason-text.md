# 0039 — "Not applicable" with the service's reason for every bond without a yield

Date: 2026-12-25
Status: proposed (lead design: [yield-reasons HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-reasons-hld.md), data-processing-service decision 0039). Extends 0022.

## Context

A bond without a yield shows a short label per reason code. The owner requires "Not applicable" with the specific reason behind an info mark. The API now words that reason in `bond.noYieldReason`.

## Decision

- When the headline reason is set (`bond.ytm.reason` in the list, `yieldToMaturity.reason` on the bond page), the YTM cell or card field and the key figure read "Not applicable", with an `InfoMark` (`panel`, titled "Not applicable") holding `bond.noYieldReason` as sent.
- The site's own per-reason short texts for the headline and the `marked` flag of 0022 go. The long texts stay for the detail rows of a figure that has its own reason.
- With `SCHEDULE_DIFFERS_FROM_TERMS` the list's YTM field shows this mark only, not also the schedule mark: both hold the same text. The choice is by the enum.

## Consequences

LLD 3.1, 4.2 and 5; tests U-WEB-55 and I-WEB-32, replacing the cases of U-WEB-54 and earlier that name the old short texts. Resync to the read OpenAPI version with the field; the shape check requires it, so the site ships after the service. Rollback: revert the site before the service removes the field.
