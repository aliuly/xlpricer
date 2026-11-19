# TODO → DONE: VBA syntax checking (tree-sitter)

**Status:** implemented 2026-10-28.  `vba/check-vba.mjs` parses the
five macro modules with the `tree-sitter-vba` grammar and fails on
`ERROR` / `MISSING` (recovery) nodes; `make check-vba` runs it, and
`make test` runs it as a prerequisite.  A vitest integration test
(`tests/integration/vba-syntax.test.ts`) covers both the clean
modules and a deliberately broken fixture.

## Goal

Catch VBA syntax errors in the macro sources (`vba/*.vba`) before they
ship inside `public/vba/template.xlsm`.  Previously nothing checked
the language: pyOpenVBA only manages the OLE container/module streams,
so a broken statement (`Set newTab ThisWorkbook.Worksheets(tabName)` —
missing `=`) built cleanly and only failed at runtime inside Excel.

## Tool choice

ViperMonkey (the original plan) was ruled out on evidence:

- **not on PyPI** — GitHub-only install, and the repo's install
  scripts were blocked without explicit consent;
- last release **v1.0.3 (2021)**, documented for the PyPy 2.7 era;
  this system only has Python 3.14;
- its own disclaimer: the grammar works on *some but not all* real
  Office VBA.

ProLeap (`uwol/proleap-vb6-parser`, MIT) is the most accurate
VB6/VBA6 parser, but its jar is neither on Maven Central nor attached
to GitHub releases, so it must be built from source with Maven (not
installed here).  Java 11 is present, so it remains the fallback if a
stricter parser is ever needed.

**`tree-sitter-vba`** (npm, MIT, v0.14.5, active 2026) fits the
existing Node toolchain, ships prebuilt bindings, and its VBA + VB6
grammar is tested against hundreds of real-world fixtures.  It is an
error-recovering parser, not a compiler: it catches malformed
statements (the goal) but not semantic errors (undefined variables,
type mismatches) — acceptable per the original TODO's scope.

## Design

- **`vba/check-vba.mjs`** (plain Node, no TS tooling needed):
  - `parser.setLanguage(VBA)` — the module itself, per the package
    README; passing `VBA.language` crashes the runtime's node-type
    metadata lookup.
  - reads sources as **latin1** (the macros are cp1252/ASCII; utf8
    would throw on stray high bytes).
  - walks the tree for `ERROR` / `MISSING` nodes and reports
    `file:line:col: ERROR near "…"` (1-based).
  - exit codes: 0 clean, 1 syntax errors, 2 missing dependencies.
  - no arguments → checks the five macro modules next to the script.
- **Make targets**: `vba/Makefile` `check:` → `node check-vba.mjs`;
  root `Makefile` `check-vba:` → `$(MAKE) -C vba check`; `test:`
  gains `check-vba` as a prerequisite, so every `make test` runs the
  syntax check first.
- **Test**: `tests/integration/vba-syntax.test.ts` shells out to the
  checker — positive (five modules → exit 0, `: OK` lines) and
  negative (a `bom.vba` copy with the missing `=` → exit 1, `ERROR`
  output naming the file).

## Install notes

- `npm install --save-dev tree-sitter@^0.25.1 tree-sitter-vba@^0.14.5`
  adds both to `devDependencies`; the packages' install scripts must
  be approved (`npm install-scripts approve …`), which is recorded in
  the `allowScripts` field of `package.json`.
- The `vba` dialect is the package's native addon; the `vb6` parser
  ships as C source only — irrelevant here, the macros are VBA.

## Caveats

- Grammar is `v0.x` — node names/tree shapes may change; the checker
  only looks at `ERROR`/`MISSING` node types, so that is low-risk.
- The checker validates the `.vba` build inputs, not the sources
  embedded in `vba/project.xlsm` — those are generated from the same
  files by `make vba`.
