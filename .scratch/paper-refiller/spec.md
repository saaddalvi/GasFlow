# Keep the refiller trade on paper

Status: done
Date: 6 December 2026

**Precedence:** this spec changes the first release spec (`.scratch/gasflow/spec.md`) and the challan-returns spec (`.scratch/challan-returns/spec.md`) wherever they conflict, in particular refiller bills, suppliers, fill state and the bill type choice. The project glossary was updated for this change (Refiller, Supplier and Fill state removed; Shop, Holding, Challan number, Bill number, Add cylinders, Write-off and Return reworded). ADR 0003 records why.

## Problem Statement

The agency has one refiller. It keeps count of the cylinders it sends there and gets back in a paper book, and wants to go on doing that. GasFlow asks staff to record those movements as bills, offers refillers and suppliers as parties, and makes every new bill start with a Type choice that staff almost always leave on Dispatch. Since refills aren't recorded, the shop's filled, empty and defective counts would drift away from reality. The app records work the agency doesn't want to do there and shows figures it can't trust.

## Solution

Refillers and suppliers leave the app. There are no refiller or supplier parties, no send to refiller and no return from refiller bills, and no refiller slip numbers. Cylinders away at the refiller count as at the shop, so the shop means every cylinder the agency has that isn't with a customer.

Fill state goes as well. Bills no longer record whether cylinders are filled, empty or defective, and the shop is counted by gas alone. On a dispatch bill's lines, the "Filled" column is still what goes out and the "Empty" column is still what comes back. Those are column names, not a stored fill state.

New bill always enters a dispatch bill, with no Type field. Admins enter Add cylinders and Write-off bills on a separate page, "Add or write off cylinders", where they choose between the two. Add cylinders no longer names a supplier. A write-off is from the shop or a customer.

A migration deletes the existing refiller and supplier parties and their bills. Today these are dummy data.

## User Stories

1. As a staff member, I want New bill to open straight onto a dispatch bill, so that I don't pick a type on every bill.
2. As a staff member, I want no Type field on the New bill form, so that I can't enter the wrong kind of bill by mistake.
3. As a staff member, I want the dispatch bill form to keep its challan number, date, customer and Filled/Empty lines as they are, so that entering a challan works the same as before.
4. As a staff member, I want no refiller or supplier offered anywhere I choose a party, so that I only see customers.
5. As a staff member, I want the Parties screen to list customers only, so that it matches the people the agency trades with in the app.
6. As a staff member, I want adding a new party to create a customer without asking for a type, so that I have nothing to choose.
7. As an admin, I want an "Add or write off cylinders" page, so that I can still record cylinders joining or leaving the business.
8. As an admin, I want to choose on that page between Add cylinders and Write-off, so that both live in one place.
9. As an admin, I want a way to reach that page from the Bills screen that only admins see, so that staff aren't offered it.
10. As a staff member who isn't an admin, I want the page refused if I open its address, so that only admins add or write off cylinders.
11. As an admin, I want Add cylinders to ask only for date, gases, quantities and notes, so that I don't need to name a supplier.
12. As an admin, I want to write in the notes where cylinders came from if I care to, so that the information isn't lost.
13. As an admin, I want a write-off to be from the shop or a customer, so that I can record scrapped or lost cylinders.
14. As an admin, I want to write off a cylinder lost at the refiller as a write-off from the shop, with a note, so that the count stays right without a refiller in the app.
15. As an admin, I want a customer write-off to work exactly as before, cleared against that customer's pending, so that nothing about customers changes.
16. As an admin, I want Correct on an Add cylinders or Write-off bill to open that page's form with the type fixed, so that I can fix a mistake where I entered it.
17. As an admin, I want Correct on a dispatch bill to open the dispatch form as before, so that correcting challans doesn't change.
18. As an admin, I want a shop write-off's lines to be a gas and a quantity, with no fill state, so that I'm not asked for something the app no longer counts.
19. As a staff member, I want the stock report to show the shop as one count per gas, so that I see a figure I can trust.
20. As a staff member, I want the stock report to show the shop, customers and the total, with no refiller column, so that it matches how the agency works.
21. As a staff member, I want the dashboard's cylinder figures to show the shop and customers only, so that there's no empty refiller section.
22. As a staff member, I want the dashboard's today activity to leave out sends to and returns from refillers, so that it only shows what the app records.
23. As a staff member, I want the day ledger to show only dispatches, returns, cylinders added, write-offs and opening stock, so that every line on it is something we enter.
24. As a staff member, I want the balance register to list customers only, so that it matches the Parties screen.
25. As a staff member, I want the stock card to be for a customer only, so that I can't pick a party type that no longer exists.
26. As a staff member, I want the Bills list's type filter to offer only the types that remain, so that filtering isn't cluttered.
27. As an admin, I want opening stock to be entered for the shop and customers only, so that it matches the parties that remain.
28. As an admin, I want the shop's opening stock to be one quantity per gas, so that I enter what I count, including cylinders at the refiller that day.
29. As an admin, I want the opening stock form's note on who still lacks opening stock to mention only the shop and customers, so that it's accurate.
30. As an admin, I want the offline backup to leave out refillers, suppliers and fill state, so that it matches the app.
31. As an admin, I want the existing dummy refiller and supplier parties and their bills deleted, so that no old figures linger.
32. As a staff member, I want a bill or line that once had a fill state to show just its gas and quantity, so that old bills read the same as new ones.
33. As a staff member, I want a bill's page to show no fill state, so that it matches the form I entered it on.
34. As a client of the API, I want a request to create a refiller or supplier refused, so that none can be added again.
35. As a client of the API, I want a request to save a send to refiller or a return from refiller refused, so that those bills can't come back.
36. As a client of the API, I want a bill line to take only a gas and a quantity, so that the contract has no fill state in it.
37. As a staff member, I want challan numbers to be unique among dispatch bills only, so that the rule matches the one paper series we write on.

## Implementation Decisions

- **Party types** shrink to shop and customer. The refiller and supplier values leave the party type enum. Party schemas, the party list, new party, party pages and the party picker drop them. A party picker that offered a type choice no longer needs one.
- **Bill types** shrink to opening stock, dispatch, return from customer, add cylinders and write-off. Send to refiller and return from refiller leave the bill type enum, the shared new-bill schema, bill type names, the "who may enter" rule and every report's type mapping.
- **Fill state** leaves the model. The bill line fill state column and the fill state enum are dropped. A line is a gas and a quantity. Allocations and pending, which already treat returns as empty and dispatches as filled, lose their fill state field. Anywhere lines of one gas were kept apart by fill state, they are now kept apart, or merged, by gas alone.
- **Shop figures** are one count per gas everywhere: stock report, dashboard, day ledger, shop figures in tests and the backup. The refiller totals ("refillers", "refiller movements", "held by refillers") leave the stock report, dashboard and holdings shapes.
- **Holdings** count customers only. Returns are only returns from customers.
- **Bill numbers:** the challan number's uniqueness rule covers dispatch bills only. The per-refiller slip number uniqueness rule and its check are removed, and so is the route that checks whether a refiller slip number is in use. Add cylinders and write-offs keep their automatic numbers. A return's optional slip number field stays as it is for old returns.
- **Add cylinders** no longer takes a supplier id. Its from party is always none.
- **Write-off from** is shop or customer. A shop write-off's lines carry gas and quantity. A customer write-off is unchanged: entered against pending and never corrected.
- **New bill form** enters only dispatch bills. The type field and its per-type configuration go. It keeps correcting dispatch bills.
- **Add or write off cylinders** is a new admin-only page with its own route. It holds a choice between Add cylinders and Write-off and the fields each needs, reusing today's add-cylinders and write-off parts of the bill form. Correcting an add cylinders or write-off bill opens this page's form with its type fixed. The Bills screen shows admins a link to it. The routes module gains the path.
- **Opening stock** is for the shop and customers. The shop's opening stock lines are gas and quantity.
- **Migration**, in one transaction and in this order:
  1. Delete allocations, bill revisions and bill lines that belong to bills of the removed types, or bills naming a refiller or supplier party.
  2. Delete those bills.
  3. Delete refiller and supplier parties.
  4. Drop the slip-number-per-refiller index and recreate the challan-number index covering dispatch bills only.
  5. Drop the fill state column and the fill state enum.
  6. Recreate the party type and bill type enums without the removed values.
  7. Update any check constraint that names fill state or the removed types, for example the one allowing a challan link on returns from customers only.

  A write-off from a refiller is a write-off of the removed kind: it names a refiller, so step 1 deletes it.
- **Generated client** is regenerated from the new schema.
- **Backup** drops refiller and supplier sections and fill state columns.
- **Glossary and ADR** are already updated (ADR 0003, "Keep the refiller trade on paper, outside the app").

## Testing Decisions

- **One seam: the API over HTTP**, through the existing test agency helper, as in the challan-returns spec. Tests assert only what the API returns: bills, holdings, pending, the stock report, the dashboard, the day ledger, the balance register, the stock card and figures. They don't inspect tables or internal functions.
- A good test states a counter scenario in domain terms and checks what a staff member would see. For example: "the shop opens with 20 Medical oxygen; a dispatch sends 8 and takes back 3; the shop shows 15 and the customer holds 5."
- **The helper changes:** the refiller and supplier helpers (send, refiller return, refiller id) go; lines lose fill state; figures return one shop count per gas, plus customers and total.
- **Deleted:** the refiller bills test file, and any refiller-only cases in other files (bill numbers, write-offs, cancel, correct, dashboard, stock report, stock card, balance register, day ledger, party pages, deactivate parties, backup).
- **Rewritten:** tests whose expected figures split the shop by fill state, or include a refiller total, now expect one count per gas.
- **New cases:**
  - creating a refiller or supplier party is refused
  - saving a send to refiller or a return from refiller is refused
  - add cylinders with a supplier id is refused
  - a write-off from the shop moves cylinders out of the shop's count
  - a challan number may repeat an add cylinders or write-off number, but not another posted dispatch's
- The migration is checked by running it on a copy of a database holding refiller, supplier and fill-state data, by hand or in a test using the test database support, and confirming the remaining figures for the shop and customers are unchanged in total.
- The web screens (New bill without Type, the Add or write off cylinders page, Correct routing, Parties, reports) are checked by hand in the browser.

## Out of Scope

- Any way of tracking the refiller's count, even on paper, inside the app.
- Telling filled cylinders at the shop from empty ones.
- Changing customer returns, matching, pending, overdue or customer write-offs.
- Recovering the deleted dummy refiller and supplier data.
- Renaming "Shop" to something that suggests it includes the refiller.

## Further Notes

- The live Neon database holds dummy data. Running the migration there deletes its refiller and supplier records. Confirm with the user before running it on the live database.
- The dispatch form's "Filled" and "Empty" column names stay because they match the paper challan.
