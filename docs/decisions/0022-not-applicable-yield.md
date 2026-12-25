# 0022 — "Not applicable" with an info mark for a bond without a payment schedule

Date: 2026-12-25
Status: accepted (owner, 2026-12-25). Follows 0017 (yield wording).

## Context

A bond whose yield reason is `NO_CASH_FLOWS` showed "Not yet from NSDL", which suggests data still to come. The owner classes these bonds as not applicable and asks for the reason behind an info mark. Decision 0021 (schedule repair, on its own branch) designs a reusable `InfoMark`; this change builds it first.

## Decision

- `NO_CASH_FLOWS` has the short text "Not applicable" and the long text "NSDL lists no upcoming payment schedule for this bond, so a yield can't be worked out." Other reasons are unchanged.
- A reason's entry in `domain/yield.ts` may be `marked`; marking another reason is all it takes to give it the same mark.
- `InfoMark` is built as 0021 designs it. The list and the bond page's YTM figure use it for marked reasons (LLD 4.2, "Marked reasons").

## Consequences

LLD 4.2; tests U-WEB-54 and I-WEB-31. No contract change. Decision 0021's implementation reuses `InfoMark`.
