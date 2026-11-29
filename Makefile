# Command contract (LLD 9.1). Every target does what AGENTS.md says; none succeeds without checking.
# Local targets need Node (version in .nvmrc) and `npm ci`; check-docs needs Python 3 (standard library only).
# None needs cloud credentials.

BIN := node_modules/.bin

.PHONY: fmt lint test-unit coverage-check build check check-docs check-contracts test-integration check-infra

## fmt: format authored code with Prettier.
fmt:
	$(BIN)/prettier --write --log-level warn .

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

## check: every real gate. The stub targets below join it in the PR that makes them real.
check: lint test-unit coverage-check check-docs build

# Stub targets: each fails until the PR named in its message replaces it with the real command,
# moves it into `check` and adds its CI stage (AGENTS.md, "Local command contract").
check-contracts:
	@echo "make check-contracts arrives in W12b (the OpenAPI copy); there is no contract to check yet." >&2
	@exit 1

test-integration:
	@echo "make test-integration arrives in W16 (app wiring and Playwright); there are no integration tests yet." >&2
	@exit 1

check-infra:
	@echo "make check-infra arrives in W14 (the first Terraform root); there is no infrastructure yet." >&2
	@exit 1
