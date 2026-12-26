# Companies: customers and their bills kept apart

Status: ready-for-agent
Date: 26 December 2026

**Precedence:** this spec changes the first release spec (`.scratch/gasflow/spec.md`) and the later specs wherever they conflict. The project glossary was updated for this change (Company and Shop bill added; Customer, Shop and Bill reworded). ADR 0005 records why, and partly supersedes ADR 0002.

## Problem Statement

The client runs more than one business. Each has its own customers, and a customer's bills belong to the business that serves them. GasFlow has one list of customers and one list of bills, so staff working for one business see everyone else's customers, and nothing says which business a bill was for.

## Solution

Each of the client's businesses is a **company**. Every customer belongs to exactly one, and a bill belongs to its customer's company. Staff choose the company they are working in from the top bar, and then see only that company's customers, bills and customer figures.

The cylinders are still one pile. All companies dispatch from the same shop, so the shop's stock, and the bills that change only the shop, are common to all of them.

| Belongs to one company | Shared by every company |
| --- | --- |
| Customers | The shop and its stock |
| Bills that name a customer | Shop bills: added cylinders, write-offs from the shop, the shop's opening stock |
| Pending and unmatched returns, overdue figures | Gases, start date, overdue limit |
| Balance register, stock card | Day ledger |
| Dashboard activity | Staff and their admin role, automatic bill numbers, the offline backup |

## User Stories

### Working in a company

1. As a staff member, I want the current company's name in the top bar of every page, so that I always know whose records I am looking at.
2. As a staff member, I want to switch company from the top bar, so that I can move between them in one step.
3. As a staff member, I want the browser to remember the company I chose last, so that I don't choose it at every sign-in.
4. As a staff member with no company chosen yet, I want to be asked for one before I see any records, so that I never work in the wrong one by accident.
5. As a staff member, I want no question at all while there is only one company, so that nothing is added to my day until a second exists.
6. As a staff member, I want to open every company, so that anyone can cover any counter.
7. As a staff member, I want to stay in the same section when I switch, so that I can compare the same screen for two companies.
8. As a staff member, I want to be asked before a part-filled form is thrown away by switching, so that I don't lose a bill I was typing.
9. As a staff member, I want a link to another company's bill or party to open and switch me to that company, so that links from colleagues work.
10. As a staff member with two tabs open on two companies, I want each page to go on offering and saving to the company it shows, so that a customer is never added to the wrong one.

### Customers and bills

11. As a staff member, I want the Parties screen, and the figures above it, to cover only the current company, so that I see only its customers.
12. As a staff member, I want a party I add to join the current company, so that I don't choose it again.
13. As a staff member, I want every customer picker to offer only the current company's customers, so that a bill can't go to the wrong company's customer.
14. As a staff member, I want one real customer of two companies to be two parties, so that their holdings and returns never mix.
15. As a staff member, I want the bill list to show the current company's bills, so that the other company's never get in the way.
16. As a staff member, I want shop bills listed in every company and marked as the shop's, so that a change in the shared stock always has a bill I can see.
17. As an admin, I want a correction to be unable to move a bill to another company's customer, so that both companies' past records stay as they were.
18. As a staff member, I want to move a party that no bill names to another company, so that I can fix one added in the wrong place.
19. As a staff member, I want the move refused once any bill names the party, so that no history changes hands.
20. As an admin, I want the opening stock page to list and offer the current company's customers and the shop, so that I can work through one company at a time.

### Figures

21. As a staff member, I want pending returns, unmatched returns, overdue figures and the balance register to cover only the current company, so that I chase the right customers.
22. As a staff member, I want the dashboard's activity to cover only the current company, so that it describes the business I am working in.
23. As a staff member, I want the stock report and dashboard to show the shop, this company's customers, other companies' customers and the total, so that the total is every cylinder the client owns.
24. As a staff member, I want only one combined number for the other companies, so that none of their customers are shown.
25. As a staff member, I want the day ledger to cover the whole shop and say so, so that it adds up and matches a physical count.
26. As a staff member, I want a customer's printed stock card and its CSV file to carry their company's name, so that the customer sees who it is from.
27. As a staff member, I want one offline backup that covers every company, grouped, so that no company is missing when the internet is down.

### Managing companies

28. As an admin, I want a Companies page where I add and rename companies, so that I don't need a developer.
29. As an admin, I want to delete a company that has no parties, so that one added by mistake doesn't stay in the menu.
30. As an admin, I want a company with parties to be impossible to delete, so that no records are lost.
31. As an admin, I want two companies never to share a name, so that nobody picks the wrong one.
32. As a staff member who isn't an admin, I want the page refused, so that only admins manage companies.
33. As the business owner, I want everything entered so far kept in a first company, "Company A", that can be renamed, so that nothing is lost.

## Implementation Decisions

### Data

- **Company** is a new table: an id and a case-insensitive unique name. It has no other details.
- **Only the party stores a company.** The shop has none and every customer has one. A bill's company is that of the customer it names, on either side. It is never stored on the bill, so the two can't disagree. A bill that names no customer is a **shop bill** and has no company.
- **First company.** The migration creates "Company A" with a fixed id and puts every existing customer in it. No bill changes.
- **Deploying safely.** Render applies migrations while the old API still runs, and the old API adds parties with no company. So the new column has a database default of the first company's fixed id. That also lets a check, "the shop has no company and everyone else has one", go in at once. The default goes in a later deployment (ticket 10).
- **Order within the migration:** add the column with no default, fill in customers only, then set the default and add the check. Adding the column with its default would put the existing shop in Company A and fail the check. CI would miss that, because a new database has no shop when its migrations run.
- **Seed.** It runs on every deployment. It creates "Company A" with the fixed id only when there is no company at all, so a renamed company is never made again. It must give the shop an explicit null company, or the default breaks the check.
- **Deleting.** Refused with a 409 while the company has any party, active or not, and refused for the last company. The foreign key restricts deletion, so a party added at the same moment can't be orphaned.

### API

- **Companies:** everyone reads the list, by name, with how many parties each has. Only admins add, rename and delete.
- **Naming the company.** Every company-scoped list or report takes a required `companyId`. Leaving it out is a 400, never "all companies", so a forgotten parameter can't mix companies. An unknown company is a 404.
- **What is asked for by id takes no company:** one party, one bill, a customer's pending rows, and the stock card.
- **Responses:** a party carries its company's id and name. A bill carries its company, or null for a shop bill, **at the top level only**. The content and party shapes that corrections store as JSON must not gain a required field, or every bill already corrected would stop opening.
- **New party** requires `companyId`. **Changing a party** accepts one, and refuses with a 409 when any bill, posted or cancelled, names the party. The check runs while the party is locked, as deactivating does.
- **Correcting a bill** to a customer of another company is refused with a 409 that says to cancel it and enter it again.
- **Entering a bill** needs no company, because its customer settles it.

| Endpoint | Covers |
| --- | --- |
| Party list, party report and its summary, return-customer picker | The company |
| Balance register, pending returns, unmatched returns | The company |
| Bill list, opening stock list, opening stock's party choices | The company and the shop |
| Dashboard: dispatched, received, net, pending, parties below zero | The company |
| Dashboard: bills entered | The company and the shop, and equal to the bill list it links to |
| Dashboard: cylinders; stock report | Shop, this company, other companies, total |
| Dashboard: shop counts below zero; day ledger | The whole shop |
| Backup, gases, start date, overdue limit, staff | Everything, as today |

- **Bill list filters:** naming a party, or searching by a party's name, leaves shop bills out, as today.
- **Stock rows** gain a count for other companies' customers, and the total includes it. A retired gas is still shown while anyone holds it, other companies' customers included.
- **Bills entered today** counts a challan and its empties once, as the bill list does. From reading the code, today's count takes them as two; ticket 05 fixes it.
- **Automatic bill numbers** stay one series across companies. Challan numbers may repeat, within a company or across them (ADR 0004).
- **Access:** choosing a company narrows what is shown. It is not a permission, and the API doesn't treat it as one.

### Web app

- **The address says which company a page is for.** Lists, reports and forms that belong to a company carry its id in their address. The page asks the API with that id and hands it to its pickers and forms, and the links in the top bar carry it on. So a tab stays in its company whatever another tab does. This matters because every saved change loads the page again (`sendChange` calls `refresh()`), and a page that read a cookie each time could turn to another company around a part-filled form.
- **The cookie is only the remembered choice.** It holds the id of the company chosen last. It fills in the company when an address lacks one, by sending the browser on to the address that has it, and is read for nothing else. If it names no existing company, it counts as no choice. With only one company, that one is always current.
- **Pages about one record take its company, not the address's:** a party, a bill, their edit and correct pages, the stock card, and lists narrowed to one party. A shop bill keeps the current company.
- **The top bar shows the company of the page on screen.** The layout is not rendered again as someone moves between pages, so each page tells the top bar its company from the client.
- **Remembering a company opened by a link.** Next.js can't set a cookie while a page renders, so opening a record saves its company through a Server Function, once, when the page is first opened. It must never run because the cookie changed or the page was loaded again, or a record being left could write its own company back over a switch.
- **Switching saves the cookie and goes to the new address in one Server Function.**
- **Choosing first:** with several companies and no valid choice, any page that needs one shows the choice instead, then carries on to the page asked for. A link to a record needs no choice.
- **Where switching goes:** to the same page for the new company, without its filters. From one bill or party, and from their edit and correct pages, it goes to that list. Pages covering everything stay as they are.
- **Part-filled forms:** nothing in the app tracks unsaved entries yet. Forms report when they have been changed, and the switcher asks first. Other ways of leaving a page stay as they are.
- **Other-companies figures** are hidden while there is only one company.
- **Companies page:** admin only. It is reached from the company menu rather than the row of links, which has little room left on a small laptop. With one company, admins reach it from the account menu.
- **Shared pages say so:** the day ledger's and stock report's headings say the shop is shared once there is a second company.

### Backup

One file. Shop stock and shop bills come first, once. Then each company, by name, has its customers with what they hold, and its bills. The contents links lead to each company.

## Testing Decisions

- **One seam: the API over HTTP**, through the existing test agency helper. Tests assert only what the API returns. They don't inspect tables or internal functions.
- **The helper** works in the first company unless told otherwise, so that existing tests need little change, and can add a second company and parties in it.
- **Every scoped endpoint gets a two-company case:** the same kind of records in both, checking that B's are absent from A's rows, totals and page counts, and that leaving out `companyId` is a 400.
- **The shared shop gets its own cases.** For example: "the shop opens with 100; A dispatches 40 and B 30; A's stock report shows 30 at the shop, 40 with its customers, 30 with other companies, 100 in all; B's shows 30, 30, 40 and 100."
- **Old corrections:** a bill whose stored earlier version has no company still opens.
- **The migration** is checked on a copy of a database with parties, bills, corrections and cancellations: every customer is in Company A, and every figure is the same before and after. A party inserted without a company, as the old API does it, lands in Company A.
- **The web app** is checked by hand in the browser, as staff and as admin, with one company and with two, and with two tabs on different companies.

## Out of Scope

- Limiting which staff may open which company.
- A view that combines companies, beyond the "other companies" figure and the backup.
- Separate stock, gases, start dates, overdue limits or number series per company.
- A company's address, logo or other details, or hiding one no longer used.
- Linking the two parties of a customer who deals with two companies.
- Moving a party that has bills, or its bills, between companies.
- Asking about unsaved entries on any way of leaving a page other than switching company.

## Further Notes

**Agreed with the project owner on 26 December 2026** in a question-by-question interview, all of it: what a company is, one party per company, open access, the shared stock, the switcher, no combined view, shared gases, start date and overdue limit, who manages and deletes companies and that one must always remain, moving a party (by any staff member, and never once any bill names it, cancelled ones included), the stock figures, the day ledger, shop bills, links, the backup and its one shop section, the name "Company A", corrections, switching, the name on the stock card, hiding the menu and the "other companies" figure while there is one company, and where the Companies page is linked.

**Listed in the summary the owner confirmed, without a question of its own:** unique company names, one series of automatic numbers, and that choosing a company is not a security barrier.

**Deploying:** a push to `main` deploys, and Vercel can be ahead of the API for a few minutes. Pages that need the new API fail to load during that time. Nothing should let a second company be added from the screens until every screen is scoped, which is why the Companies page comes last. Ask the project owner before pushing.
