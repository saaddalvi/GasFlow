# 03: New bill is dispatch-only, and an "Add or write off cylinders" page

**What to build:** New bill opens straight onto a dispatch bill, with no Type field, for staff and admins alike. Admins add or write off cylinders on a new page, "Add or write off cylinders", where they choose between Add cylinders and Write-off (from the shop or a customer, as today). The Bills screen shows admins a link to it. Staff don't see the link, and the page refuses them. Correct on an Add cylinders or Write-off bill opens this page's form with its type fixed. Correct on a dispatch bill opens the dispatch form as before. See `.scratch/paper-refiller/spec.md`.

**Blocked by:** 01 Remove suppliers, 02 Remove refillers

**Status:** done

- [x] New bill shows no Type field and saves a dispatch bill. The challan number, date, customer and Filled/Empty lines work as before.
- [x] The "Add or write off cylinders" page exists at its own route and is linked from the Bills screen for admins only. A non-admin who opens it is refused.
- [x] Add cylinders and write-offs (shop and customer) save from the new page as they did from New bill.
- [x] Correct routes each bill to the right form, with the type fixed.
- [x] No API change is needed. The existing API tests still pass.
- [ ] Checked by hand in the browser as staff and as admin.
