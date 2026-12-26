# 09: Companies page, and moving a party

**What to build:** Admins add, rename and delete companies on a page of their own, reached from the company menu, or from the account menu while there is only one. A party added under the wrong company can be moved to the right one from its edit page, as long as no bill names it. The Companies page is the step that lets a second company exist, so it comes after every screen has been scoped. See `.scratch/companies/spec.md`.

**Blocked by:** 02, 03, 04, 05, 06, 07, 08

**Status:** ready-for-agent

- [ ] The page lists companies by name with how many parties each has.
- [ ] An admin can add and rename a company. A refused name shows why and keeps what was typed.
- [ ] Delete is offered only on a company with no parties, when it isn't the last, and asks first.
- [ ] The link to the page shows for admins only, on a wide screen and on a phone, and the page refuses everyone else.
- [ ] A new or renamed company shows in the company menu at once. Deleting the current one leads to choosing another, or to the only one left.
- [ ] Changing a party accepts a `companyId`, from any staff member, as other changes to a party are.
- [ ] The move is refused with a reason when any bill names the party, whether posted or cancelled, opening stock included.
- [ ] A bill and a move saved at the same moment can't both succeed: the check runs while the party is locked.
- [ ] A moved party appears in the new company's lists and pickers, and not in the old one's.
- [ ] With several companies, the edit page offers the company when it can be changed, and otherwise says why it can't. With one, it shows nothing about companies.
- [ ] The whole feature is checked by hand in the browser, as staff and as admin, with one company and with two.

## Comments

- From the review of ticket 07: when another tab deletes the company this tab is in, the page asks for a company, but the top bar still shows the deleted one and lists it as current until another is chosen or the page is reloaded. A tab opened while there was one company also shows no menu for a second until it is reloaded.
