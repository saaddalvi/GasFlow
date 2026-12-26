# 06: Offline backup grouped by company

**What to build:** The offline backup stays one file for everything. Shop stock and shop bills come first, once. Each company then follows by name, with its customers and what they hold, and its bills. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** done

- [x] The file has one section for shop stock and one for shop bills, then a section for each company with its customers and bills.
- [x] Every customer, and every bill within the file's dates, appears exactly once, under the right company.
- [x] A company with no customers or bills is listed and says so.
- [x] The links at the top lead to the shop's sections and to each company.
- [x] The file still opens with no internet, reads well on a phone, and shows a company's name as text, never as markup.

## Comments

- The backup still takes no company. A bill is placed by the company of the customer it names, and one that names none is a shop bill, so opening stock and write-offs go to either.
- Each company's part has its customers and then its bills. A company whose bills are all older than the file's dates says that there are none, and still lists its customers.
- The phone layout went by the ids of the customers and bills parts, which can no longer be unique, so it now goes by the kind of table.
- Looked at in Chrome at 375 and 1100 pixels wide with four companies, one of them empty and one with a 100-letter name.
