# 07: Choose and switch company

**What to build:** The top bar shows the current company and lets anyone switch. The browser remembers the choice in a cookie. A link to another company's record opens and switches to that company. Until there is a second company, only the name shows. See `.scratch/companies/spec.md`, under "Web app", for how the page, the top bar and the cookie are kept in step.

Add a second company through the API to check this by hand, as the Companies page comes last.

**Blocked by:** 02, 03, 04, 05

**Status:** done

- [x] With several companies, a menu in the top bar lists them by name and switches, on a wide screen and on a phone. It works by keyboard, and marks the current one.
- [x] With one company, its name shows with no menu, and nobody is asked to choose.
- [x] The choice is still there after closing the browser and signing in again.
- [x] With several companies and no valid choice, including a remembered company since deleted, a page that needs one asks first and then carries on to the page asked for.
- [x] Switching on a list, report or empty form opens the same page for the new company with its filters cleared. From one bill or party, or its edit or correct page, it goes to that list. Pages that cover everything stay as they are.
- [x] Opening a link to another company's bill, party, stock card, or list narrowed to one party shows it, changes the top bar to its company, and remembers that company. A shop bill keeps the current one.
- [x] Lists, reports and forms of a company carry its id in their address, and one opened without it is sent on to the address that has it.
- [x] Two tabs: tab 1 has a part-filled new bill for A, and tab 2 switches to B. In tab 1, the pickers still offer A's customers, a customer added from the bill joins A, and afterwards the form, its entries and the top bar are all still A's.
- [x] Switching away from a bill or party of A leaves B remembered, never A again.

## Comments

- The only list narrowed to one party that has an address of its own is the stock card. The bill, pending and unmatched lists ignore a party in theirs, as before, since a party's own page lists its bills and returns.
- Opening a link to a list of another company shows that company but doesn't remember it. Only choosing or switching, and opening a bill, party or stock card, do. Otherwise reloading one tab would undo a switch made in another. Reloading a bill, party or stock card in the browser does count as opening it again; the page loading itself again after a change does not.
- A page that covers everything, or a shop bill, has no company in its address. It keeps the tab's, and after a full reload shows the one chosen last.
- On a phone the top bar shows the company in place of the agency's name, as there isn't room for both.
- The web app gained its first tests, in `apps/web/test`, for which company a page is for and where a switch leads.
- Checked in headless Chrome with sign-in replaced by a stand-in, on a production build and a database of its own: one company and two, as admin and as staff, 375, 1024 and 1280 pixels wide, by keyboard, with two tabs, with a deleted company remembered, with a 100-letter name, and with the API stopped under a part-filled bill. Not checked with real Clerk accounts.
