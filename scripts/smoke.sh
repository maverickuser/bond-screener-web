#!/usr/bin/env bash
# S-WEB-01 (testing strategy; LLD 9.3): the deployed site answers with its production headers and
# caching, and CloudFront reaches the screener API with an accepted origin secret. Run only by the
# smoke job of deploy.yml after an active deploy, never on a pull request. Requests are unsigned and
# need no AWS credentials; nothing is asserted about bond data.
#
#   scripts/smoke.sh https://bonds.kagent.app
set -euo pipefail

base_url="${1:?Pass the deployed site URL, such as https://bonds.kagent.app}"
base_url="${base_url%/}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
expected_csp="$(jq -er '."Content-Security-Policy"' "$ROOT/infra/application/site-headers.json")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

# fetch GETs the URL $1 and prints its status ("000" when there is no response); it leaves the
# headers in $work/headers and the body in $work/body.
fetch() {
  local status
  rm -f "$work/headers" "$work/body"
  status="$(curl --silent --show-error --max-time 30 --dump-header "$work/headers" \
    --output "$work/body" --write-out '%{http_code}' "$1")" || status=000
  touch "$work/headers" "$work/body"
  echo "$status"
}

# header prints the value of the last response header named $1 (case-insensitive) in $work/headers.
header() {
  tr -d '\r' <"$work/headers" | awk -v name="$1" '
    index($0, ":") && tolower(substr($0, 1, index($0, ":") - 1)) == tolower(name) {
      value = substr($0, index($0, ":") + 1); sub(/^[ \t]+/, "", value); found = value
    }
    END { print found }'
}

# fail reports one failed check as a workflow error and counts it.
fail() {
  echo "::error::S-WEB-01 failed: $*"
  failures=$((failures + 1))
}

status="$(fetch "$base_url/")"
cp "$work/body" "$work/index.html"
if [ "$status" = 200 ] && [ "$(header Content-Security-Policy)" = "$expected_csp" ] &&
  [ "$(header Cache-Control)" = no-cache ]; then
  echo "S-WEB-01: / answered 200 with the production CSP and no-cache."
else
  fail "/ answered $status with Cache-Control '$(header Cache-Control)' and CSP '$(header Content-Security-Policy)'"
fi

asset="$(grep -oE '/assets/[A-Za-z0-9._-]+\.js' "$work/index.html" | head -n 1 || true)"
if [ -z "$asset" ]; then
  fail "index.html names no hashed asset under /assets/"
else
  status="$(fetch "$base_url$asset")"
  if [ "$status" = 200 ] && [[ "$(header Cache-Control)" == *immutable* ]]; then
    echo "S-WEB-01: $asset answered 200 with immutable caching."
  else
    fail "$asset answered $status with Cache-Control '$(header Cache-Control)'"
  fi
fi

status="$(fetch "$base_url/no-such-page")"
if [ "$status" = 404 ]; then
  echo "S-WEB-01: /no-such-page answered 404."
else
  fail "/no-such-page answered $status"
fi

# A unique, valid canonical facets query: the first call must reach the API (200 JSON), the second
# must be served from the edge cache. The pair is retried once with a new query.
for attempt in 1 2; do
  query="q=smoke$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')"
  first="$(fetch "$base_url/v1/screener/facets?$query")"
  type="$(header Content-Type)"
  second="$(fetch "$base_url/v1/screener/facets?$query")"
  cache="$(header X-Cache)"
  if [ "$first" = 200 ] && [[ "$type" == application/json* ]] && [ "$second" = 200 ] &&
    { [ "$cache" = "Hit from cloudfront" ] || [ "$cache" = "RefreshHit from cloudfront" ]; }; then
    echo "S-WEB-01: /v1/screener/facets answered 200 JSON, then a CloudFront hit."
    break
  fi
  echo "Attempt $attempt/2: facets answered $first ($type), then $second with X-Cache '$cache'" >&2
  if [ "$attempt" = 2 ]; then
    fail "/v1/screener/facets did not answer 200 JSON followed by a CloudFront hit"
  fi
done

if [ "$failures" -eq 0 ]; then
  echo "S-WEB-01 passed."
fi
exit "$((failures > 0 ? 1 : 0))"
