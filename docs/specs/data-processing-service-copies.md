# Copies from data-processing-service

These files are byte-for-byte copies from [data-processing-service](https://github.com/maverickuser/data-processing-service), kept here so the site's types and mock fixtures can be checked against the API it calls (LLD section 5). Never edit them here: change them in data-processing-service, merge there, then re-sync.

Source commit: `cf7f892ae226c339b653fcd5a872e2fae88dcc0c` (origin/main, committed 2026-12-21).

SHA-256 of the copy: `43650f96feddadac711fae903c2e02d3255a555015f53a2ce9286ee285916285`.

| Copy | Role here |
|---|---|
| [data-processing-service-read-openapi.yaml](data-processing-service-read-openapi.yaml) | Read OpenAPI 1.8.0 (decision 0017, copied at commit cf7f892 of data-processing-service); authoritative for `GET /v1/screener/bonds`, `GET /v1/screener/facets`, `GET /v1/screener/bonds/{isin}` and `GET /v1/screener/bonds/{isin}/volumes`. `src/api/generated/readApi.ts` is generated from it, and `make check-contracts` validates every Playwright fixture against it |

Re-sync after a merged change to the file in data-processing-service, in a `docs/` PR here. The script reads the source commit's file with `git show` (never the working tree), rewrites the two lines above and regenerates `src/api/generated`:

```sh
scripts/sync_dps_openapi.sh ../data-processing-service          # copy from its origin/main (fetch it first)
scripts/sync_dps_openapi.sh --check                             # offline: copy against the recorded SHA-256, types against the copy
scripts/sync_dps_openapi.sh --check ../data-processing-service  # also against the recorded commit's file
```

`make check-contracts` runs the offline check (CI has no access to data-processing-service); `make check-contracts DPS_DIR=../data-processing-service` adds the checkout comparison.

Offline limit: without a checkout the check proves only that the copy, the recorded SHA-256 and the generated types agree with each other. It cannot tell that they match data-processing-service, because a PR could change the copy and this record together. Any PR that changes the copy or this file must therefore include a `make check-contracts DPS_DIR=<data-processing-service checkout>` run as PR evidence (LLD section 5).
