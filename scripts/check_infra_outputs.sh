#!/usr/bin/env bash
# Output guard of `make check-infra` (LLD 8): no Terraform output may reference the origin secret, so
# it fails when an output block in a *.tf file, or a *.tf.json file declaring an output, names
# screener_origin_secret or aws_ssm_parameter. A text check, like the zone guard; it needs no Terraform.
#
#   scripts/check_infra_outputs.sh infra/application
set -euo pipefail

dir="${1:?Pass the Terraform root, such as infra/application}"
[ -d "$dir" ] || { echo "check-infra: $dir is missing; the output guard could not finish." >&2; exit 1; }
pattern='screener_origin_secret|aws_ssm_parameter'
found=0

# In HCL, every line from an `output` header to the brace that closes its block is checked.
while IFS= read -r -d '' file; do
  awk -v pattern="$pattern" '
    !inside && /^[[:space:]]*output[[:space:]]/ { inside = 1; depth = 0 }
    inside {
      if ($0 ~ pattern) { print FILENAME ":" FNR ": " $0; bad = 1 }
      depth += gsub(/[{]/, "{") - gsub(/[}]/, "}")
      if (depth <= 0 && $0 ~ /[}]/) inside = 0
    }
    END { exit bad }' "$file" || found=1
done < <(find "$dir" -name '*.tf' -not -path '*/.terraform/*' -print0)

# In JSON, a file that declares an output and names the secret anywhere fails.
while IFS= read -r -d '' file; do
  if grep -q '"output"[[:space:]]*:' "$file" && grep -En "$pattern" "$file"; then
    found=1
  fi
done < <(find "$dir" -name '*.tf.json' -not -path '*/.terraform/*' -print0)

if [ "$found" -ne 0 ]; then
  echo "check-infra: a Terraform output references the origin secret; no output may be derived from it (LLD 8)." >&2
  exit 1
fi
