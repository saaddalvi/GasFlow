# 03: Bills and opening stock of one company

**What to build:** The bill list shows one company's bills together with shop bills, which are marked as the shop's. The opening stock page lists and offers that company's customers and the shop. A correction can't move a bill to another company's customer. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** done

- [x] The bill list requires `companyId` and returns that company's bills, of either status, and every shop bill. Other companies' bills are absent from the rows, total and page counts.
- [x] Narrowing the list to a party, or by a party's name, leaves shop bills out, as today.
- [x] The other filters (number, slip number, type, dates, entered on, status, pending) work within the company.
- [x] Shop bills are marked as the shop's in the list and on their own page.
- [x] A bill's page names its company, or says that it is the shop's.
- [x] The opening stock list and its party choices require `companyId` and cover that company's customers and the shop. The shop is offered in every company until its opening stock is entered, and then in none.
- [x] Correcting a dispatch bill to a customer of another company is refused with a message that says to cancel it and enter it again. A correction within the company works as before.
- [x] Two bills in different companies can have the same challan number, and each list finds only its own.

## Comments

- The dashboard's "Bills entered" still counts every company's bills, so once there is a second company it can differ from the bill list it links to. Ticket 05 scopes it.
- Each listed bill also carries its company, or null for a shop bill, which is how the list marks one.
- The refusal to move a bill to another company's customer comes before the one about returns matched to it, as cancelling those returns would not make the move possible.
