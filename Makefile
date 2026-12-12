# Filename: Makefile
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>

.DEFAULT_GOAL := help
PNPM ?= pnpm
WEB_EXT := $(PNPM) exec web-ext

.PHONY: help test-android licenses install install-hooks fmt format-check lint typecheck headers test coverage build build-test \
        lint-ext check pre-commit package run test-firefox store-shots clean

help: ## Show the available commands
	@grep -E '^[a-zA-Z_-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[35m%-14s\033[0m %s\n", $$1, $$2}'

install: ## Install the dependencies (pnpm, frozen lockfile)
	$(PNPM) install --frozen-lockfile

install-hooks: ## Enable the git pre-commit hook (headers, format, lint, types, unit tests)
	git config core.hooksPath .githooks
	chmod +x .githooks/pre-commit

fmt: ## Format the sources with Prettier
	$(PNPM) exec prettier --write .

format-check: ## Check the formatting (no changes)
	$(PNPM) exec prettier --check .

lint: ## Lint the TypeScript with ESLint (zero warnings allowed)
	$(PNPM) exec eslint . --max-warnings 0

typecheck: ## Type-check with the TypeScript compiler (strict)
	$(PNPM) exec tsc --noEmit

headers: ## Check the Filename/Created on/Author header of every source file
	scripts/check-headers.sh
	scripts/test-check-headers.sh

test: ## Run the unit tests
	$(PNPM) exec vitest run

coverage: ## Run the unit tests with coverage (fails under 80% lines or functions on the core)
	$(PNPM) exec vitest run --coverage

build: ## Bundle the extension into dist/
	node scripts/build.mjs

build-test: ## Bundle the test variant (adds the WebDriver hook) into dist-test/
	node scripts/build.mjs --test

lint-ext: build ## Lint the built extension with web-ext (AMO rules)
	$(WEB_EXT) lint --source-dir dist --warnings-as-errors

check: headers format-check lint typecheck coverage lint-ext ## Headers, format, lint, types, tests with coverage, web-ext lint

pre-commit: headers format-check lint typecheck test ## Quick checks run by the git pre-commit hook

package: build ## Build the .xpi and the AMO source zip into web-ext-artifacts/
	$(WEB_EXT) build --source-dir dist --artifacts-dir web-ext-artifacts --overwrite-dest \
		--filename "rabiscador-{version}.xpi"
	@ls web-ext-artifacts/*.xpi
	scripts/check-package.sh
	scripts/source-zip.sh

run: build ## Run Firefox with the extension in a throwaway profile
	$(WEB_EXT) run --source-dir dist --no-config-discovery --start-url about:debugging

test-firefox: build-test ## Run the WebDriver tests in a real Firefox (throwaway profile)
	$(PNPM) exec vitest run --config vitest.e2e.config.ts

store-shots: build-test ## Regenerate the 1280x800 store screenshots into store/ (needs Firefox and ImageMagick)
	rm -rf .store-shots && SHOT_DIR=.store-shots $(PNPM) exec vitest run --config vitest.shots.config.ts
	for f in .store-shots/*.png; do convert "$$f" -filter Lanczos -resize 1280x800! -strip "store/$$(basename $$f)"; done
	rm -rf .store-shots

licenses: ## List the licenses of the development dependencies (nothing third-party is shipped)
	$(PNPM) licenses list

test-android: build ## Run the pen/touch script on a running Android emulator or device (adb)
	scripts/test-android.sh

clean: ## Remove the build output
	rm -rf dist dist-test web-ext-artifacts coverage
