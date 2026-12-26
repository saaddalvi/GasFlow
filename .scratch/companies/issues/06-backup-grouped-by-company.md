# 06: Offline backup grouped by company

**What to build:** The offline backup stays one file for everything. Shop stock and shop bills come first, once. Each company then follows by name, with its customers and what they hold, and its bills. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The file has one section for shop stock and one for shop bills, then a section for each company with its customers and bills.
- [ ] Every customer, and every bill within the file's dates, appears exactly once, under the right company.
- [ ] A company with no customers or bills is listed and says so.
- [ ] The links at the top lead to the shop's sections and to each company.
- [ ] The file still opens with no internet, reads well on a phone, and shows a company's name as text, never as markup.
