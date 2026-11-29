# Command contract (LLD 9.1). Every target does what AGENTS.md says; none succeeds without checking.
# Local targets need Node (version in .nvmrc) and `npm ci`; check-docs needs Python 3.9+ (stdlib only);
# fmt and check-infra also need Terraform 1.16.4. None needs cloud credentials.

BIN := node_modules/.bin
TERRAFORM ?= terraform
INFRA_DIR := infra/application

.PHONY: fmt lint test-unit coverage-check build check check-docs check-contracts test-integration check-infra

## fmt: format authored code with Prettier and Terraform.
fmt:
	$(BIN)/prettier --write --log-level warn .
	$(TERRAFORM) fmt -recursive infra

## lint: Prettier check, ESLint (module rules of LLD 2.1) and the TypeScript compiler.
lint:
	$(BIN)/prettier --check --log-level warn .
	$(BIN)/eslint --max-warnings 0 .
	$(BIN)/tsc --noEmit -p tsconfig.json
	$(BIN)/tsc --noEmit -p tsconfig.node.json

## test-unit: Vitest unit tests with a unit-only V8 coverage report in coverage/.
test-unit:
	$(BIN)/vitest run --coverage

## coverage-check: fail unless unit line coverage of src/ is strictly greater than 95%.
coverage-check: test-unit
	node scripts/check_coverage.mjs coverage/coverage-summary.json

## build: Vite production build into dist/.
build:
	$(BIN)/vite build

## check-docs: the U-WEB-19 self-test, then the documentation check (LLD 9.1, harness guide 7.1).
check-docs:
	python3 -I scripts/test_check_docs.py
	python3 -I scripts/check_docs.py

## check-infra: Terraform fmt check, validate and the mocked `terraform test` (LLD 8); no AWS credentials.
## The kagent.app zone is never managed here, so a hosted-zone resource fails the check (I-INF-04).
check-infra:
	$(TERRAFORM) fmt -check -recursive infra
	@if grep -rEn 'resource[[:space:]]+"aws_route53_zone"' infra; then \
	  echo "infra must not manage a hosted zone; use var.hosted_zone_id (LLD 8)." >&2; exit 1; fi
	$(TERRAFORM) -chdir=$(INFRA_DIR) init -backend=false -input=false -lockfile=readonly
	$(TERRAFORM) -chdir=$(INFRA_DIR) validate
	$(TERRAFORM) -chdir=$(INFRA_DIR) test

## check: every real gate. The stub targets below join it in the PR that makes them real.
check: lint test-unit coverage-check check-docs build check-infra

# Stub targets: each fails until the PR named in its message replaces it with the real command,
# moves it into `check` and adds its CI stage (AGENTS.md, "Local command contract").
check-contracts:
	@echo "make check-contracts arrives in W12b (the OpenAPI copy); there is no contract to check yet." >&2
	@exit 1

test-integration:
	@echo "make test-integration arrives in W16 (app wiring and Playwright); there are no integration tests yet." >&2
	@exit 1
