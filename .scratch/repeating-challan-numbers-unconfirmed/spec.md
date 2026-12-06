# Challan numbers repeat with no confirmation

Status: done
Date: 7 December 2026

**Precedence:** this spec supersedes `.scratch/repeating-challan-numbers/spec.md` and its issues wherever they conflict. That spec's confirmation step, and the date shown on a shared challan number, are removed. A challan number may still repeat. The glossary entry for Challan number is already updated. ADR 0004 is edited in place to match.

## Problem Statement

Staff can now enter a challan number that another posted dispatch bill already has, but only after seeing a warning and confirming it. The business does not want that step. A repeated number is not a big deal, and the warning slows down taking the order. Lists and reports also add a date to a shared challan number, which the business does not want either.

## Solution

A challan number that is already on another bill saves like any other number. There is no warning, no confirmation and no refusal, on a new bill or on a correction. "Challan 1234" always reads as just the number, wherever it appears, whether or not another bill shares it. Searching by challan number still finds every bill with it.

## User Stories

1. As a staff member, I want to save a bill with a challan number that is already on another bill, so that a repeat of the booklet's numbers does not slow me down.
2. As a staff member, I want no warning while I type a challan number that has been used, so that the form stays quiet.
3. As a staff member, I want no confirmation box or extra click before saving a repeated number, so that every bill is saved the same way.
4. As a staff member, I want the Save button to work as soon as the other fields are valid, whatever the challan number is, so that a repeat never blocks me.
5. As an admin, I want to correct a bill's challan number to one already used by another bill with no prompt, so that corrections are as easy as new bills.
6. As an admin, I want to correct other fields of a bill whose number is shared, so that old repeats never get in the way.
7. As a staff member, I want "Challan 1234" to read the same on every screen whether or not another bill has that number, so that screens are not cluttered with dates.
8. As a staff member, I want the bill list, pending list, returns, unmatched returns, stock card and reports to show the plain number, so that I see one consistent name.
9. As a staff member, I want searching or filtering by challan number to find every bill with it, so that I can still see all the uses of a number.
10. As a staff member, I want a return that is matched or written on a challan to stay on the right bill even when two bills share a number, so that pending and holdings stay correct.
11. As an admin, I want a bill with a repeated number to be corrected and cancelled like any other bill, so that repeats need no special handling.
12. As the business owner, I want a script or an out-of-date form that saves a repeated number to succeed, so that no client is refused for it.
13. As the business owner, I want the paper booklet to stay the source of challan numbers, so that the app follows the agency's own record.
14. As a staff member, I want a challan number that is not a repeat to save exactly as it does today, so that nothing else about taking an order changes.
15. As a developer, I want the old confirmation flag, refusal and lookup route gone from the code, so that nothing stays behind that nobody uses.

## Implementation Decisions

- **Uniqueness rule:** challan numbers stay non-unique among dispatch bills. The plain, non-unique index on challan number stays, and no new migration is needed. Add cylinders and write-off numbers are unaffected.
- **Bill ledger:** creating a dispatch bill and correcting one no longer look for other bills with the same challan number, and never refuse a number because it is in use. The check, the confirmation flag it read, and the refusal it raised are deleted.
- **Request schemas:** the optional "repeat confirmed" flag is removed from the shared create and correct request schemas. A client that still sends it is not refused for sending it, and the value is ignored.
- **Refusal:** the distinct refusal for an unconfirmed repeat, with its list of earlier bills, is removed from the API and from the shared refusal types.
- **Number-use route:** the route the form called while the number was typed is removed. Nothing calls it any more.
- **Challan references and names:** a challan reference no longer carries the dispatch's date or a "shared by more than one bill" marker. The display name of a bill and the phrase used on a return are the plain number, as they were before the repeat feature. The bill list, bill pages, returns, unmatched returns, the stock card, the pending, unmatched and party reports and the stock card rows all lose the marker, and so does the work that computed it when they were built.
- **Search:** unchanged. Anywhere challan number is searched or filtered, it matches every bill with that number.
- **Web form:** the challan number field becomes a plain field. It no longer asks the API whether the number is in use, shows no earlier bills, has no confirmation control, and no longer blocks saving or clears a confirmation when the number changes. It does not special-case a correction form either. The form also stops handling the "unconfirmed repeat" answer from the server.
- **Allocations and links:** returns, matches and write-offs keep pointing at dispatch bills by id, never by number. Nothing may identify a dispatch bill by its challan number alone.
- **Backup:** unchanged.
- **Docs:** ADR 0004 is edited in place: a repeat is allowed with no confirmation, and it no longer lists the confirmation or the date on a shared number. The "Consequences" section keeps the point that the database does not guarantee unique numbers and that nothing may identify a bill by number alone. The earlier spec and its three issues are marked superseded by this one.

## Testing Decisions

- A good test sends requests to the API and checks what comes back and what the screens and reports show. It does not look at how the ledger is built inside.
- **One seam:** the existing API request tests. No new seam and no web test. The form is checked by hand.
- **Add:** creating a dispatch bill with a number already on a posted dispatch bill succeeds with no confirmation and both bills exist. Correcting a bill to a number another bill has succeeds. A request that still sends the old flag succeeds. A return written or matched on one of two bills that share a number lands on that bill. Searching by the number returns both bills.
- **Delete:** tests of the unconfirmed-repeat refusal, the lookup route, the confirmed repeat, and the date or shared marker on challan names. The shared-challan-numbers test file goes with them, apart from any case that still holds under the new rule.
- **Update:** tests that expect a plain challan name on a number shared by two bills.
- **Prior art:** the bill-numbers, correct-bills, bill-list, pending-returns, unmatched-returns and stock-card tests, and the shared-challan-numbers test, which the current feature added.

## Out of Scope

- Any limit on how often a number may repeat, or on the gap between repeats.
- A different kind of warning, such as a hint that does not block, or a log of repeats.
- Changing how returns, matches or write-offs find their bill.
- Changing add cylinders or write-off numbering.
- Changing old data. No rows change.

## Further Notes

- The two earlier commits that added the confirmation and the dates have not been deployed against, per ADR 0004 written the same day, so editing the ADR in place is fine rather than adding a superseding one.
- A mistyped number that matches an old bill now saves with no hint at all. The business accepted this.
