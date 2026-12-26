# 07: Choose and switch company

**What to build:** The top bar shows the current company and lets anyone switch. The browser remembers the choice in a cookie. A link to another company's record opens and switches to that company. Until there is a second company, only the name shows. See `.scratch/companies/spec.md`, under "Web app", for how the page, the top bar and the cookie are kept in step.

Add a second company through the API to check this by hand, as the Companies page comes last.

**Blocked by:** 02, 03, 04, 05

**Status:** ready-for-agent

- [ ] With several companies, a menu in the top bar lists them by name and switches, on a wide screen and on a phone. It works by keyboard, and marks the current one.
- [ ] With one company, its name shows with no menu, and nobody is asked to choose.
- [ ] The choice is still there after closing the browser and signing in again.
- [ ] With several companies and no valid choice, including a remembered company since deleted, a page that needs one asks first and then carries on to the page asked for.
- [ ] Switching on a list, report or empty form opens the same page for the new company with its filters cleared. From one bill or party, or its edit or correct page, it goes to that list. Pages that cover everything stay as they are.
- [ ] Opening a link to another company's bill, party, stock card, or list narrowed to one party shows it, changes the top bar to its company, and remembers that company. A shop bill keeps the current one.
- [ ] Lists, reports and forms of a company carry its id in their address, and one opened without it is sent on to the address that has it.
- [ ] Two tabs: tab 1 has a part-filled new bill for A, and tab 2 switches to B. In tab 1, the pickers still offer A's customers, a customer added from the bill joins A, and afterwards the form, its entries and the top bar are all still A's.
- [ ] Switching away from a bill or party of A leaves B remembered, never A again.
