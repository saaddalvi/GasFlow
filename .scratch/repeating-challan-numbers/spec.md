# Challan numbers that can repeat

Status: superseded by .scratch/repeating-challan-numbers-unconfirmed/spec.md
Date: 7 December 2026

**Precedence:** this spec changes the challan-number uniqueness rule in the first release spec (`.scratch/gasflow/spec.md`), the challan-returns spec (`.scratch/challan-returns/spec.md`) and the paper-refiller spec (`.scratch/paper-refiller/spec.md`) wherever they conflict. The glossary entry for Challan number was updated for this change. ADR 0004 records why.

## Problem Statement

Staff write each order by hand on the agency's challan booklet, which has a number printed on every page, then type that number into the challan number field. The booklet's numbers are numeric (four or five digits, or more) and, after a long time, come round again. GasFlow keeps challan numbers unique among posted dispatch bills for all time, so when a number genuinely repeats, staff cannot enter the challan at all. They have to invent a different number, which no longer matches the paper.

## Solution

A challan number may be used by more than one posted dispatch bill, but only when staff confirm the repeat. When the number typed is already on a posted dispatch bill, the form shows that bill (its date and customer) and asks staff to confirm that this is a genuine repeat. The bill saves only once they do. The API enforces it: a repeat is refused unless the request says it was confirmed. Correcting a bill's number follows the same rule. A cancelled bill's number is free and never triggers the warning.

Wherever a bill is called "Challan 1234", staff see its date as well, "Challan 1234 · 12 Mar 2024", when more than one posted dispatch bill shares the number. Otherwise it reads as before.

## User Stories

1. As a staff member, I want to enter a challan number that the booklet has come round to again, so that the bill matches the paper in my hand.
2. As a staff member, I want to be told, while I type, that the challan number is already on an earlier bill, so that I notice a typo before saving.
3. As a staff member, I want the warning to show the earlier bill's date and customer, so that I can tell a genuine repeat from a mistyped number.
4. As a staff member, I want to confirm the repeat in one step, so that a real repeat does not slow down taking the order.
5. As a staff member, I want the bill to refuse to save until I confirm a repeat, so that I cannot repeat a number by accident.
6. As a staff member, I want the confirmation to go away if I change the number, so that confirming one number does not carry over to another.
7. As a staff member, I want a number that is free to save without any extra step, so that the usual case is no slower than today.
8. As a staff member, I want the warning to list every earlier bill with the number when there are several, so that I see the whole history of it.
9. As a staff member, I want a cancelled bill's number to count as free, so that re-entering a challan after cancelling it needs no confirmation.
10. As an admin, I want correcting a bill's challan number to a number already used to ask for the same confirmation, so that a correction cannot repeat a number by accident.
11. As an admin, I want correcting a bill without changing its number to need no confirmation, so that fixing other fields is not blocked by an old repeat.
12. As an admin, I want a bill that is corrected to a repeated number to show up with its date in lists, so that it is not mistaken for the earlier one.
13. As a staff member, I want "Challan 1234" in the bill list to carry its date when two bills share the number, so that I can tell which one I mean.
14. As a staff member, I want the pending list to carry the date on a repeated challan number, so that I know which dispatch the cylinders are pending on.
15. As a staff member, I want "on challan #1234" on a return to carry the date when the number is shared, so that I can see which dispatch the empties came back on.
16. As a staff member, I want a number used by one bill only to look as it does today, so that the screens do not get noisier.
17. As a staff member, I want searching or filtering by challan number to find every bill with it, so that I can see both uses.
18. As a staff member, I want a return that is matched or written on a challan to stay on the right bill even when two share a number, so that pending and holdings stay correct.
19. As a staff member, I want cancelling one of two bills that share a number to leave the other's reference without a date, so that the screens read as if the number was used once.
20. As the business owner, I want the paper booklet to stay the source of challan numbers, so that the app follows the agency's own record.
21. As the business owner, I want the app to refuse a repeat without confirmation even when the form is stale or a script saves the bill, so that the rule cannot be bypassed.
22. As an admin, I want a bill with a repeated number to be correctable and cancellable like any other, so that repeats cause no special handling.
23. As a staff member, I want the confirmation wording to say plainly that the number is already on another bill, so that I understand what I am agreeing to.

## Implementation Decisions

- **Uniqueness rule:** challan numbers are no longer unique among posted dispatch bills. A migration drops the unique index on challan number that covers posted dispatch bills, and replaces it with a plain, non-unique index so that lookups by number stay fast. Add cylinders and write-off numbers are unaffected: they stay automatic, and they never conflicted with challan numbers.
- **Where the rule lives:** the bill ledger, which already checks the rules for every operation in one transaction. Creating a dispatch bill, and correcting one in a way that changes its challan number, look for posted dispatch bills with the same number (excluding the bill being corrected). If there are any and the request does not confirm a repeat, the operation is refused with a clear error that carries the earlier bills. If the request confirms the repeat, it goes ahead.
- **Concurrency:** two staff members saving the same new number at the same moment may both succeed without either seeing the other. This is accepted: both bills are valid repeats of an earlier number or of each other, and the database no longer promises uniqueness. The check and the write still happen in one transaction.
- **Confirmation on the API:** the create and correct requests for dispatch bills gain an optional flag meaning "this repeat is confirmed". It defaults to false. A request that confirms a number that is not a repeat is accepted and the flag is ignored. The flag is part of the shared request schemas, so the web form and the API agree.
- **Refusal shape:** the refusal for an unconfirmed repeat is distinct from other validation errors, so that the form can tell it apart and show the confirmation. It lists each earlier bill with its id, date and customer. The old message "Challan number N is already in use." goes.
- **Correction:** correcting a bill whose challan number is unchanged never asks for confirmation, even if the number is shared with another bill. Only a change to a number that another posted dispatch bill has triggers it.
- **Cancelled bills:** only posted bills count. Cancelling a bill removes it from the lookup, as before.
- **Number-use check:** the route the form calls while the number is typed now answers with every posted dispatch bill that has the number (id, date, customer), not one. It still excludes the bill being corrected when the form says so. It is advisory: saving does its own check.
- **Challan references:** a challan reference carries the date of the dispatch it names, in addition to its id and number. The display name of a bill, and the phrase used on a return, add the date after the number when more than one posted dispatch bill shares that number, and not otherwise. This is worked out from the posted dispatch bills at the moment the screen or report is built, so cancelling a bill changes how the other reads. The places that show a challan name are the bill list and bill pages, the pending list, returns written on a challan, unmatched returns, the stock card and the reports that list bills.
- **Search:** wherever challan number is searched or filtered, it matches every bill that has the number.
- **Web form:** the challan number field's warning changes from "already used" to a confirmation. It shows the earlier bills, and a checkbox or button confirms the repeat. Saving is blocked until the repeat is confirmed. Changing the number clears the confirmation. On a correction form, the check is skipped while the number equals the bill's own saved number. If the server answers that a repeat is unconfirmed, for example because another bill took the number meanwhile, the form shows the confirmation then.
- **Allocations and links:** returns, matches and write-offs refer to a dispatch bill by its id, never by its number, so they are unaffected. Nothing may be added that identifies a dispatch bill by its challan number alone.
- **Backup:** unchanged, since it holds bills as they are.
- **Glossary and ADR** are already updated (ADR 0004, "Let a challan number repeat, with staff confirming").

## Testing Decisions

- **One seam: the API over HTTP**, through the existing test agency helper, as in the earlier specs. Tests assert only what the API returns: the number-use answer, saved bills, the refusal, pending, bill lists and references. They do not inspect tables or internal functions.
- A good test states a counter scenario in domain terms. For example: "challan 1234 was dispatched to Asha last year; a new dispatch with challan 1234 to Ravi is refused until the repeat is confirmed; once confirmed, both bills exist and each reads 'Challan 1234' with its date."
- **Prior art:** the existing bill number tests (they check the number-use route, a repeat refused, a cancelled bill's number freed, and corrections to a used number) and the correct, cancel and pending tests. These tests change from "refused" to "refused unless confirmed".
- **Changed:** the cases that expect "Challan number N is already in use." now expect the unconfirmed-repeat refusal, and the cases that expected a refusal for good now also save with the confirmation.
- **New cases:**
  - a dispatch with a number used by a posted dispatch bill is refused without confirmation and saved with it
  - the refusal lists every earlier bill with its date and customer
  - a confirmed flag on a number that is free saves normally
  - the number-use answer lists all bills with the number, and omits the bill being corrected
  - a cancelled bill's number does not need confirmation
  - a correction that changes the number to a used one is refused without confirmation and saved with it
  - a correction that leaves a shared number unchanged needs no confirmation
  - two bills sharing a number each show their date in the bill list, pending list and return references, and a bill with a unique number does not
  - cancelling one of two bills that share a number makes the other's reference lose its date
  - a return written on one of two same-numbered challans counts against that dispatch, not the other
  - an add cylinders or write-off number does not trigger the warning
- The migration is checked by running it on a copy of a database holding challan numbers and confirming that every bill is unchanged and a repeat can then be saved.
- The web form (warning, confirmation, clearing it on change, correction) and the dated references are checked by hand in the browser.

## Out of Scope

- Limiting repeats by year, customer or booklet, or asking staff for a booklet identifier.
- Letting only admins confirm a repeat.
- Warning about a cancelled bill's number.
- Changing Add cylinders and write-off numbering, return slip numbers, or customer returns, matching, pending or overdue rules.
- Merging, renumbering or reporting on existing repeats. There are none, since the old rule forbade them.

## Further Notes

- The live Neon database holds dummy data, and the migration only drops an index and adds one, so it changes no rows. Confirm with the user before running it on the live database.
- The confirmation wording should name the earlier bill plainly, for example: "Challan 1234 is already on a bill for Asha Traders, 12 Mar 2024. Is this a repeat of the number?"
