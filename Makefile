# Command contract (LLD 9.1). Every target does what AGENTS.md says; none succeeds without checking.
# Local targets need Node (version in .nvmrc) and `npm ci`; check-docs needs Python 3.9+ (stdlib only);
# fmt and check-infra also need Terraform 1.16.4. None needs cloud credentials.

BIN := node_modules/.bin
TERRAFORM ?= terraform
INFRA_DIR := infra/application
# DPS_DIR: an optional data-processing-service checkout for check-contracts (CI has none).
DPS_DIR ?=

.PHONY: fmt lint test-unit coverage-check build check check-docs check-contracts test-integration check-infra

## fmt: format authored code with Prettier and Terraform.
fmt:
	$(BIN)/prettier --write --log-level warn .
	$(TERRAFORM) fmt -recursive infra

## lint: Prettier check, ESLint (module rules of LLD 2.1) and the TypeScript compiler (src/, config
## files and scripts, and the Playwright specs with the DOM library).
lint:
	$(BIN)/prettier --check --log-level warn .
	$(BIN)/eslint --max-warnings 0 .
	$(BIN)/tsc --noEmit -p tsconfig.json
	$(BIN)/tsc --noEmit -p tsconfig.node.json
	$(BIN)/tsc --noEmit -p tsconfig.e2e.json

## test-unit: Vitest unit tests with a unit-only V8 coverage report in coverage/.
test-unit:
	$(BIN)/vitest run --coverage

## coverage-check: fail unless unit line coverage of src/ is strictly greater than 95%.
coverage-check: test-unit
	node scripts/check_coverage.mjs coverage/coverage-summary.json

## build: Vite production build into dist/, then the 200 KB gzipped JS budget (LLD 7).
build:
	$(BIN)/vite build
	node scripts/check_bundle.mjs dist

## check-docs: the U-WEB-19 self-test, then the documentation check (LLD 9.1, harness guide 7.1).
check-docs:
	python3 -I scripts/test_check_docs.py
	python3 -I scripts/check_docs.py

## check-infra: Terraform fmt check, the zone guard, init without a backend, validate and the mocked
## `terraform test` (LLD 8); no AWS credentials.
## Zone guard (I-INF-04): the kagent.app zone is never managed here, so an aws_route53_zone resource in
## HCL (a block header) or any aws_route53_zone key in JSON (data sources included) under infra fails the check, and so does any module in infra/application, whose
## resources the guard could not see. grep exits 0 on a match, 1 on none and 2 on an error; 2 fails too.
## Output guard: scripts/check_infra_outputs.sh fails when any output references the origin secret.
check-infra:
	$(TERRAFORM) fmt -check -recursive infra
	@guard() { \
	  [ -d "$$3" ] || { echo "check-infra: $$3 is missing; the zone guard could not finish." >&2; exit 1; }; \
	  grep -rEn --exclude-dir=.terraform --include="$$2" "$$1" "$$3"; status=$$?; \
	  if [ $$status -eq 0 ]; then echo "check-infra: $$4" >&2; exit 1; fi; \
	  if [ $$status -ne 1 ]; then echo "check-infra: grep failed (exit $$status) on $$3; the zone guard could not finish." >&2; exit 1; fi; \
	}; \
	zone="infra must not manage a hosted zone; use var.hosted_zone_id (LLD 8)."; \
	module="infra/application must not call modules: the zone guard cannot see their resources (LLD 8)."; \
	guard '^[[:space:]]*resource[[:space:]]+"?aws_route53_zone"?[[:space:]{]' '*.tf' infra "$$zone"; \
	guard '"aws_route53_zone"' '*.tf.json' infra "$$zone"; \
	guard '^[[:space:]]*module[[:space:]]+("|[[:alpha:]_])' '*.tf' $(INFRA_DIR) "$$module"; \
	guard '"module"[[:space:]]*:' '*.tf.json' $(INFRA_DIR) "$$module"
	scripts/check_infra_outputs.sh $(INFRA_DIR)
	$(TERRAFORM) -chdir=$(INFRA_DIR) init -backend=false -input=false -lockfile=readonly
	$(TERRAFORM) -chdir=$(INFRA_DIR) validate
	$(TERRAFORM) -chdir=$(INFRA_DIR) test

## test-integration: build the site, then run the Playwright tests against it on Chromium, WebKit
## and Firefox, with /v1/screener/* mocked on the same origin (LLD 9.1). Needs the browsers:
## `npx playwright install chromium webkit firefox`.
test-integration: build
	$(BIN)/playwright test

## check-contracts: the OpenAPI copy against its recorded SHA-256 (and, with DPS_DIR set to a
## data-processing-service checkout, against the recorded commit's file), the generated types against
## the copy, and every Playwright fixture against the copy's response schemas (LLD 5, C-WEB-01/02).
check-contracts:
	scripts/sync_dps_openapi.sh --check $(DPS_DIR)
	node scripts/check_fixtures.mjs

## check: every real gate.
check: lint test-unit coverage-check check-contracts check-docs build test-integration check-infra
