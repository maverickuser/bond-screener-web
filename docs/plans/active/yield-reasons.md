# Why a bond has no yield

Lead design and task DAG: [yield-reasons HLD](https://github.com/maverickuser/data-processing-service/blob/main/docs/specs/yield-reasons-hld.md). Decision: [0039](../../decisions/0039-no-yield-reason-text.md).

| Task | Scope | Test IDs |
|---|---|---|
| T3 | this design commit; resync the read OpenAPI; "Not applicable" and the reason mark (LLD 3.1, 3.2, 4.2); move this plan to `completed/` and update the status file | U-WEB-55, I-WEB-32 |

It starts after the service's `noYieldReason` is deployed. Merging deploys.

## Progress log

- 2026-12-25: design written.
