# 04: Drop fill state

**What to build:** With refills off the app, the shop can't tell filled cylinders from empty ones, so the app stops recording fill state at all. A bill line is a gas and a quantity. The shop is one count per gas on the stock report, dashboard, day ledger and backup. Bill pages and the Bills list show no fill state. Opening stock and shop write-offs ask only for gas and quantity. On dispatch bills, the "Filled" (out) and "Empty" (back) columns stay as labels. A migration drops the fill state column and enum. See `.scratch/paper-refiller/spec.md` and ADR 0003.

**Blocked by:** 02 Remove refillers, 03 New bill is dispatch-only, and an "Add or write off cylinders" page

**Status:** done

- [x] Bill lines, allocations, pending and every shared schema carry no fill state. The API takes lines as a gas and a quantity.
- [x] Shop figures everywhere are one count per gas. Totals are unchanged by the migration.
- [x] Opening stock, shop write-offs and Add cylinders forms have no fill state field. The dispatch form keeps its Filled/Empty labels.
- [x] Bill pages, the Bills list and the backup show no fill state.
- [x] The migration drops the column and the enum, and any check naming them.
- [x] The test agency helper's lines and figures lose fill state. Tests that expected the shop split by fill state now expect one count per gas.
- [x] Typecheck, lint and the API tests pass. Checked by hand in the browser.
