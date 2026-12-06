#!/usr/bin/env bash
# Copy data-processing-service's read OpenAPI into docs/specs, or check the copy (LLD 5, C-WEB-01).
#
#   scripts/sync_dps_openapi.sh DPS_CHECKOUT            copy from the checkout's merged origin/main
#   scripts/sync_dps_openapi.sh --check [DPS_CHECKOUT]  change nothing; exit 1 on any drift
#
# A sync reads the file with `git show origin/main:...` (never the working tree), writes the copy,
# records the commit and the copy's SHA-256 in data-processing-service-copies.md and regenerates
# src/api/generated. --check needs no network or checkout: the copy must match the recorded SHA-256
# and the generated types must match the copy. Given a checkout (fetched beforehand; the script never
# fetches), --check also compares the copy byte for byte with the recorded commit's file, requires
# that commit to be on the checkout's origin/main, and notes a newer file there without failing.
# OPENAPI_TS overrides the openapi-typescript binary (tests).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE_PATH=docs/specs/data-processing-service-read-openapi.yaml
COPY="$ROOT/$SOURCE_PATH"
RECORD="$ROOT/docs/specs/data-processing-service-copies.md"
TYPES="$ROOT/src/api/generated/readApi.ts"
OPENAPI_TS="${OPENAPI_TS:-$ROOT/node_modules/.bin/openapi-typescript}"

# fail prints a message to stderr and exits 1.
fail() { echo "sync_dps_openapi: $*" >&2; exit 1; }

# sha256 prints the SHA-256 of the file $1 (sha256sum on Linux, shasum on macOS).
sha256() {
  if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# recorded prints the value of the record line starting with $1 (the backticked hex string).
recorded() { sed -n "s/^$1 \`\([0-9a-f]*\)\`.*/\1/p" "$RECORD"; }

# types runs openapi-typescript on the copy with the flags the committed types were made with.
types() { "$OPENAPI_TS" "$COPY" --immutable -o "$TYPES" "$@"; }

check=false
if [ "${1:-}" = "--check" ]; then check=true; shift; fi
[ $# -le 1 ] || fail "usage: $0 [--check] [DPS_CHECKOUT]"
checkout="${1:-}"
$check || [ -n "$checkout" ] || fail "a sync needs a data-processing-service checkout: $0 DPS_CHECKOUT"

if $check; then
  commit="$(recorded 'Source commit:')"
  digest="$(recorded 'SHA-256 of the copy:')"
  [ ${#commit} -eq 40 ] && [ ${#digest} -eq 64 ] || fail "$RECORD records no full source commit and SHA-256."
  [ -f "$COPY" ] || fail "$SOURCE_PATH is missing. Run: $0 DPS_CHECKOUT"
  [ "$(sha256 "$COPY")" = "$digest" ] ||
    fail "$SOURCE_PATH differs from the copy recorded at $commit. Never edit it here; run: $0 DPS_CHECKOUT"
  if [ -n "$checkout" ]; then
    git -C "$checkout" merge-base --is-ancestor "$commit" origin/main 2>/dev/null ||
      fail "the recorded commit $commit is not on $checkout's origin/main."
    git -C "$checkout" show "$commit:$SOURCE_PATH" | cmp -s - "$COPY" ||
      fail "$SOURCE_PATH differs from its file at $commit."
    git -C "$checkout" show "origin/main:$SOURCE_PATH" | cmp -s - "$COPY" ||
      echo "sync_dps_openapi: note: origin/main has a newer read OpenAPI; re-sync in a docs/ PR." >&2
  fi
  types --check >/dev/null || fail "src/api/generated is not generated from the copy. Run: $0 DPS_CHECKOUT"
  echo "The read OpenAPI copy matches $commit and the generated types match the copy."
  exit 0
fi

commit="$(git -C "$checkout" rev-parse origin/main)"
date="$(git -C "$checkout" show -s --format=%cs "$commit")"
git -C "$checkout" show "$commit:$SOURCE_PATH" >"$COPY"
digest="$(sha256 "$COPY")"
sed -i.bak -e "s/^Source commit: .*/Source commit: \`$commit\` (origin\/main, committed $date)./" \
  -e "s/^SHA-256 of the copy: .*/SHA-256 of the copy: \`$digest\`./" "$RECORD"
rm -f "$RECORD.bak"
types >/dev/null
echo "Copied $SOURCE_PATH from origin/main ($commit) and regenerated src/api/generated."
