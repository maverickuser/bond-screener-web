# 0002 — Merge without deploying until the OIDC role and secrets exist

Date: 2026-11-28
Status: accepted (G2 approved 2026-11-28)

## Context

At G1 the owner chose "merge now, deploy later": the repository's code, Terraform and deploy workflow are written and checked in CI without credentials, and the owner creates the GitHub OIDC deploy role and sets the secrets afterwards. No merge may deploy before then, and nothing is ever applied from a workstation.

## Decision

- `deploy.yml` runs on every push to `main` and on manual dispatch, but its first job, `gate`, checks that both `AWS_ROLE_TO_ASSUME` and `HOSTED_ZONE_ID` are set. When either is empty it writes a notice and succeeds, and no later job runs: no role is assumed, no Terraform runs, nothing is uploaded. Only `main` deploys (added in W19 by the owner): on any other ref, such as a manual run on a branch or tag, the gate is inactive in the same way (LLD 9.3).
- Once both are set, the next push to `main` or a manual run reruns every CI gate on that commit, applies `infra/application`, uploads the assets and then `index.html`, invalidates the HTML paths, and runs the smoke case.
- Pull requests never receive credentials; `ci.yml` has no `id-token` permission.
- The deploy role's trust and least-privilege permissions, including `ssm:GetParameter` on data-processing-service's origin-secret parameter, are listed in LLD section 8.1; its ARN is `pending` and is not written into the repository.
- Alarm notifications are not a precondition: `alert_email` stays unset for the pilot (accepted risk, G2 review).

## Consequences

- Merging the bootstrap and feature PRs is safe at any time; the site goes live only when the owner acts.
- The first active deploy creates the state bucket, the certificate (DNS validation in the shared zone), the distribution and the alias records. An existing `bonds.kagent.app` record stops the apply rather than being overwritten.
- Tests: I-INF-06, S-WEB-01.
