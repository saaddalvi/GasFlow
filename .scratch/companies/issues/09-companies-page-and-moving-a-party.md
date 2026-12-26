# 09: Companies page, and moving a party

**What to build:** Admins add, rename and delete companies on a page of their own, reached from the company menu, or from the account menu while there is only one. A party added under the wrong company can be moved to the right one from its edit page, as long as no bill names it. The Companies page is the step that lets a second company exist, so it comes after every screen has been scoped. See `.scratch/companies/spec.md`.

**Blocked by:** 02, 03, 04, 05, 06, 07, 08

**Status:** done

- [x] The page lists companies by name with how many parties each has.
- [x] An admin can add and rename a company. A refused name shows why and keeps what was typed.
- [x] Delete is offered only on a company with no parties, when it isn't the last, and asks first.
- [x] The link to the page shows for admins only, on a wide screen and on a phone, and the page refuses everyone else.
- [x] A new or renamed company shows in the company menu at once. Deleting the current one leads to choosing another, or to the only one left.
- [x] Changing a party accepts a `companyId`, from any staff member, as other changes to a party are.
- [x] The move is refused with a reason when any bill names the party, whether posted or cancelled, opening stock included.
- [x] A bill and a move saved at the same moment can't both succeed: the check runs while the party is locked.
- [x] A moved party appears in the new company's lists and pickers, and not in the old one's.
- [x] With several companies, the edit page offers the company when it can be changed, and otherwise says why it can't. With one, it shows nothing about companies.
- [x] The whole feature is checked by hand in the browser, as staff and as admin, with one company and with two.

## Comments

- From the review of ticket 07: when another tab deletes the company this tab is in, the page asks for a company, but the top bar still shows the deleted one and lists it as current until another is chosen or the page is reloaded. A tab opened while there was one company also shows no menu for a second until it is reloaded.
- That is settled: a page that finds its companies differ from the top bar's loads the top bar again. A deleted company goes from it, and a tab opened while there was one company gets its menu, without a reload. Pages that cover everything, such as Gases, don't look, so a tab staying on those finds out on its next page of a company.
- A bill and a move at the same moment: if the bill is first, the move is refused. If the move is first, the bill is then accepted, and belongs to the new company, as entering a bill names no company. So both can succeed one after the other, but a party with a bill is never moved.
- A bill corrected from one customer to another no longer names the first, who can then be moved, though the bill's earlier versions still show their name.
- If a party's bills can't be loaded, its edit page says the move could not be checked, and doesn't offer it.
- Checked in headless Chrome with sign-in replaced by a stand-in, on a production build and a database of its own: every page as staff and as admin, with one company and with two, two tabs, and the Companies page and menus at 375, 1024 and 1280 pixels wide. Not checked with real Clerk accounts, or in other browsers.
- From the review: the reason a delete was refused stays to be read when a party has just joined the company, or it has become the last one. A name being added, and a company chosen for a party, are kept when the page can't be loaded again. These, and the top bar being loaded again from the Companies and edit party pages, were tested in jsdom after the browser check above, not in a browser.
