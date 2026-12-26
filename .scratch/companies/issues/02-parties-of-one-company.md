# 02: Parties and customer pickers of one company

**What to build:** The Parties screen, the figures above it and every customer picker cover one company. This takes in the party list, the party report with its summary, and the return-customer picker, each of which now requires `companyId`. The web app's pages hand the company they were loaded with to their pickers, which send it with every search. See `.scratch/companies/spec.md`.

**Blocked by:** 01

**Status:** done

- [x] With customers in two companies, the party list and the return-customer picker return only the asked company's, with totals and page counts to match.
- [x] The party report's summary (active customers, cylinders with customers, below zero) counts only that company.
- [x] Each of these answers 400 without `companyId`, and 404 for an unknown company.
- [x] The pickers on the new bill form, the write-off form, the stock card and every other form that offers customers list only the company of the page they are on.
- [x] Pickers send the company id their page gives them, and work out none of their own.

## Comments

- The opening stock form's party choices still cover every company. They come from their own endpoint, which ticket 03 scopes.
