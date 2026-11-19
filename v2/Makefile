PRICES_URL = https://aliuly.github.io/pipeline/prices-latest.json
PRICE_INCLUDES = public/includes/*.csv
XLSX_ASSUMPTIONS = public/assumptions.csv
XLSX_COMPONENTS = public/preload.csv
XLSX_OUTPUT = pricing.xlsx
XLSM_OUTPUT = pricing.xlsm
VBA_TEMPLATE = public/vba/template.xlsm
PIPELINE_OUTPUT = out.json
DUPLICATES_OUTPUT = duplicates.txt
V1_OUTPUT ?= $(basename $(FILE))-v2.xlsx
BASE ?= /


.PHONY: help install ci dev build preview test regen-test pipeline duplicates v1 xlsx xlsm vba clean manifest


help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' Makefile | sort | \
	  awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-30s\033[0m %s\n", $$1, $$2}'

node_modules: package.json
	npm install
	@touch $@

lint: node_modules ## run linting
	npm run lint

test: check-vba node_modules ## run tests
	npm run test:run

regen-test: node_modules ## Regenerate test snapshots after workbook/formula changes
	@echo "Syncing assumptions fixture from public/assumptions.csv"
	cp public/assumptions.csv tests/fixtures/assumptions.csv
	npx vitest run -u
	@echo
	@echo "Snapshot changes (review before committing):"
	git diff --stat -- tests/integration/__snapshots__ tests/fixtures/assumptions.csv

check-vba: ## VBA syntax check (tree-sitter)
	$(MAKE) -C vba check

install: node_modules ## Install npm dependencies

ci: package-lock.json ## Clean install npm dependencies (for CI/CD)
	npm ci
	@touch node_modules

manifest: ## Generate includes/manifest.json from git history
	@echo "Generating includes manifest…"
	@for f in public/includes/*.csv; do \
		[ -f "$$f" ] || continue; \
		name=$$(basename "$$f"); \
		ts=$$(git log -1 --format=%cI -- "$$f"); \
		sha=$$(git log -1 --format=%h -- "$$f"); \
		msg=$$(git log -1 --format=%s -- "$$f"); \
		echo "  $$name -> $$ts ($$sha) $$msg"; \
	done
	@python3 -c '\
	import json, subprocess, os, glob; \
	out={}; \
	[out.update({os.path.basename(f):{"version":subprocess.check_output(["git","log","-1","--format=%cI","--",f]).decode().strip(),"sha":subprocess.check_output(["git","log","-1","--format=%h","--",f]).decode().strip(),"message":subprocess.check_output(["git","log","-1","--format=%s","--",f]).decode().strip()}} if os.path.isfile(f) else None) for f in sorted(glob.glob("public/includes/*.csv"))]; \
	json.dump(out, open("public/includes/manifest.json","w"), indent=2); \
	print("Wrote public/includes/manifest.json")'

dev: manifest vba node_modules ## Start Vite dev server
	npm run dev

build: manifest vba node_modules ## Build for production (use BASE=./ for GH Pages)
	npm run build -- --base=$(BASE)

preview: build ## Preview production build locally
	npm run preview

vba: ## Build the VBA host workbook (public/vba/template.xlsm)
	$(MAKE) -C vba

pipeline: node_modules ## Test pricing pipeline from CLI.  use PRICES_URL to change targets
	npx tsx src/prices/cli.ts $(PRICES_URL) -o $(PIPELINE_OUTPUT) --verbose $(PRICE_INCLUDES)

duplicates: node_modules ## Report duplicate _XlTitle_/region pairs.  use PRICES_URL to change targets
	npx tsx src/prices/duplicates.ts $(PRICES_URL) -o $(DUPLICATES_OUTPUT) --verbose $(PRICE_INCLUDES)

v1: node_modules ## Convert a v1 workbook to v2 (FILE=<v1-workbook>.xlsx).  Override vars as needed
	@test -n "$(FILE)" || { echo "usage: make v1 FILE=<v1-workbook>.xlsx"; exit 1; }
	npx tsx src/xlsx/cli.ts $(PRICES_URL) $(PRICE_INCLUDES) \
		--from-v1 $(FILE) \
		-o $(V1_OUTPUT) \
		--assumptions $(XLSX_ASSUMPTIONS) \
		--verbose

xlsx: node_modules ## Generate plain XLSX workbook (no VBA).  Override vars as needed
	npx tsx src/xlsx/cli.ts $(PRICES_URL) $(PRICE_INCLUDES) \
		-o $(XLSX_OUTPUT) \
		--assumptions $(XLSX_ASSUMPTIONS) \
		--components Components=$(XLSX_COMPONENTS) \
		--verbose

xlsm: vba node_modules ## Generate macro-enabled XLSM workbook.  Override vars as needed
	npx tsx src/xlsx/cli.ts $(PRICES_URL) $(PRICE_INCLUDES) \
		-o $(XLSM_OUTPUT) \
		--xlsm $(VBA_TEMPLATE) \
		--assumptions $(XLSX_ASSUMPTIONS) \
		--components Components=$(XLSX_COMPONENTS) \
		--verbose

clean: ## Remove generated artifacts
	$(MAKE) -C vba clean
	rm -f $(XLSX_OUTPUT) $(XLSM_OUTPUT) $(PIPELINE_OUTPUT) $(DUPLICATES_OUTPUT) *-v2.xlsx *-v2.xlsm


