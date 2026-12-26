# 03: Bills and opening stock of one company

**What to build:** The bill list shows one company's bills together with shop bills, which are marked as the shop's. The opening stock page lists and offers that company's customers and the shop. A correction can't move a bill to another company's customer. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The bill list requires `companyId` and returns that company's bills, of either status, and every shop bill. Other companies' bills are absent from the rows, total and page counts.
- [ ] Narrowing the list to a party, or by a party's name, leaves shop bills out, as today.
- [ ] The other filters (number, slip number, type, dates, entered on, status, pending) work within the company.
- [ ] Shop bills are marked as the shop's in the list and on their own page.
- [ ] A bill's page names its company, or says that it is the shop's.
- [ ] The opening stock list and its party choices require `companyId` and cover that company's customers and the shop. The shop is offered in every company until its opening stock is entered, and then in none.
- [ ] Correcting a dispatch bill to a customer of another company is refused with a message that says to cancel it and enter it again. A correction within the company works as before.
- [ ] Two bills in different companies can have the same challan number, and each list finds only its own.
