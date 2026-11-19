# xlpricer v2

## Trim Workbook functionality

Currently there are two implementations.  Excel VBA and TypeScript.
They need to be kept manually in sync.

## Formula-template references (`!` and `!!`)

The `!!` seen in formula templates is the project's own naming
convention for whole-column references.  It has nothing to do with
JavaScript's `!!` operator, which coerces values to booleans.

When the workbook generator registers a BOM column in the
formula-template map (`refMap`), it creates two entries:

- `Sheet!colname` → a single column letter, e.g. `'_BOMTemplate'!$G`
- `Sheet!!colname` → a full column range, e.g. `'_BOMTemplate'!$G:$G`

The resolver in `src/xlsx/xlu.ts` doesn't attach any special meaning
to the exclamation marks.  It simply replaces whatever sits between
`{ }` braces in a formula template with the matching map entry.  The
doubled marks only serve as a naming convention that tells a
reader—and the template author—"this reference is a whole column."

That distinction matters because some Excel functions need an entire
column to work.  For example, a template like
`SUMIFS({tab!!YEAR_2026}, {tab!!f_qty}, "<>Total*", ...)` expands into
something like
`SUMIFS('_BOMTemplate'!$X:$X, '_BOMTemplate'!$G:$G, "<>Total*", ...)`,
so `SUMIFS` has a full range to scan.  Single-cell references use a
different convention (`#name`, resolved per row), so the `!` / `!!`
split keeps the three kinds of references—column letter, whole
column, and row-specific cell—easy to tell apart in formulas.

## Keeping `make test` green after formula changes

Any change to workbook generation (formulas in `src/xlsx/bom.ts`,
`src/xlsx/overview.ts`, etc., or defaults in `public/assumptions.csv`)
will change the generated workbook, and the integration test snapshot
(`tests/integration/__snapshots__/generator.test.ts.snap`) records
those outputs.  So:

- Run `make regen-test` to regenerate the snapshot (it also syncs the
  assumptions fixture — see below) and review the diff to make sure it
  contains exactly the changes you intended.
- Commit the snapshot together with the code change, so `make test`
  stays green in CI.
- If you change `public/assumptions.csv`, also update the test fixture
  `tests/fixtures/assumptions.csv` to keep the two in sync
  (`make regen-test` does this for you).

## Release

Rolling release: the deploy workflow publishes whatever is on
`main`.
