# Copies from data-processing-service

These files are byte-for-byte copies from [data-processing-service](https://github.com/maverickuser/data-processing-service), kept here so the site's types and mock fixtures can be checked against the API it calls (LLD section 5). Never edit them here: change them in data-processing-service, merge there, then re-sync.

Source commit: `0621982e9b88a54b22c744919f8a0be32e8c49aa` (origin/main, committed 2026-12-06).

SHA-256 of the copy: `e35c5c293813bc064b2f82a4eaab3f49bf4acf4dab062775d8ce20ea7a301918`.

| Copy | Role here |
|---|---|
| [data-processing-service-read-openapi.yaml](data-processing-service-read-openapi.yaml) | Read OpenAPI 1.1.0; authoritative for `GET /v1/screener/bonds` and `GET /v1/screener/facets`. `src/api/generated/readApi.ts` is generated from it, and `make check-contracts` validates every Playwright fixture against it |

Re-sync after a merged change to the file in data-processing-service, in a `docs/` PR here. The script reads the source commit's file with `git show` (never the working tree), rewrites the two lines above and regenerates `src/api/generated`:

```sh
scripts/sync_dps_openapi.sh ../data-processing-service          # copy from its origin/main (fetch it first)
scripts/sync_dps_openapi.sh --check                             # offline: copy against the recorded SHA-256, types against the copy
scripts/sync_dps_openapi.sh --check ../data-processing-service  # also against the recorded commit's file
```

`make check-contracts` runs the offline check (CI has no access to data-processing-service); `make check-contracts DPS_DIR=../data-processing-service` adds the checkout comparison.
