# 05: Dashboard and stock figures over a shared shop

**What to build:** The dashboard's activity covers one company. Its cylinder figures, and the stock report, show the shared shop, this company's customers, other companies' customers as one number, and the true total. The day ledger stays whole and says that it covers the shop for every company. See `.scratch/companies/spec.md`.

This also fixes a fault found while reading the code: "bills entered today" appears to count a challan and its empties as two bills, though the bill list it links to shows one. Confirm it with a failing test first.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] The dashboard and stock report require `companyId`.
- [ ] The shop opens with 100 of a gas, A dispatches 40 and B 30. A's figures read 30 at the shop, 40 with its customers, 30 with other companies and 100 in all. B's read 30, 30, 40 and 100.
- [ ] Dispatched, received, net, the day and month comparisons, customers sent to, pending returns, and parties below zero cover only the company. Shop counts below zero cover the whole shop.
- [ ] Bills entered today counts the company's bills and shop bills, counts a challan with empties once, and equals the total of the bill list it links to.
- [ ] A retired gas is still shown while only another company's customers hold it.
- [ ] The day ledger takes no company and gives the same figures whichever is chosen.
- [ ] While there is only one company, the "other companies" figure is hidden and the headings read as today. With two, the stock report and day ledger say that the shop is shared.
