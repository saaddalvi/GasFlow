# 04: Customer reports of one company

**What to build:** The three reports that chase customers cover one company: pending returns with their overdue marks, unmatched returns, and the balance register. Each requires `companyId`. A customer's stock card, which is asked for by party and so takes no company, carries the name of their company in print and in the CSV file, in place of the shop's. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** done

- [x] With pending and unmatched cylinders in two companies, each list returns only the asked company's rows, total and page counts.
- [x] The balance register's parties and its summary (held, below zero) cover only that company, for any date and any choice of what to show.
- [x] Each of those three answers 400 without `companyId`.
- [x] Pending returns and unmatched returns can still be narrowed to one customer.
- [x] The overdue limit is still one setting. Changing it changes what is overdue in every company.
- [x] Matching an unmatched return offers and accepts only that customer's bills, as today.
- [x] The stock card's response carries the customer's company.
- [x] The printed card is headed with the company's name.
- [x] The CSV file's first row reads "Company" and the company's name, in place of "Shop" and the shop's. A name that a spreadsheet would take for a formula is made safe, as other text is.
- [x] The figures on the card are unchanged.

## Comments

- The dashboard's pending returns and parties below zero still cover every company, so once there is a second company they can differ from the lists they link to. Ticket 05 scopes them.
- Narrowing either list to another company's customer gives an empty list, as the bill list does.
