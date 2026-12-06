# Challans that take back empties

Status: ready-for-agent
Date: 6 December 2026

**Precedence:** this spec changes the first release spec (`.scratch/gasflow/spec.md`) wherever they conflict, in particular its Receive empties screen, paper kinds and vehicles. The project glossary defines the terms used below; it was updated for this change (Challan number, Dispatch bill, Return; Paper kind removed).

## Problem Statement

The agency writes every delivery on one kind of paper, a challan, and a customer usually hands back empties at the same counter visit that they receive filled cylinders. GasFlow does not fit that:

- The new-bill form asks for a "Bill number" and a "Paper kind" (bill or cash memo), though the shop only ever writes challans.
- It asks for a vehicle on every paper bill, though nobody tracks which vehicle carried which cylinders.
- The empties a customer hands back must be entered separately, on the Receive empties screen, against each earlier dispatch bill by hand. One visit becomes two entries, and the second is the slow one.

## Solution

- The agency's own paper number is called the **Challan No** everywhere, and there is one series of challan numbers with no paper kind.
- Vehicles are removed from the app entirely.
- Each line of a dispatch bill has a gas, a **Filled** quantity and an **Empty returned** quantity. The filled cylinders go to the customer; the empties come back to the shop as that challan's return. The empties lower the customer's holding and clear their oldest pending cylinders of that gas automatically. Anything beyond what is pending is saved as an unmatched return.
- The Receive empties screen is removed: every return is now written on a challan. The Unmatched returns list, matching an unmatched return to a dispatch bill, the Pending returns report and all past returns stay.

## User Stories

### Challan number

1. As a staff member, I want the number field on a dispatch bill labelled "Challan No", so that it matches the paper in my hand.
2. As a staff member, I want the number field on a send to refiller labelled "Challan No", so that all the agency's own paper is named alike.
3. As a staff member, I want bill lists, bill pages, search and reports to show "Challan No" for dispatch bills and sends to a refiller, so that the name is the same wherever I look.
4. As a staff member, I want a return from refiller to keep the refiller's slip number, so that it still matches the refiller's paper.
5. As a staff member, I want to be warned while typing a challan number already used on a posted bill, so that I catch a mistyped or duplicate challan.
6. As a staff member, I want saving to be refused when another posted bill already has that challan number, in any year, so that no two bills share a challan.
7. As a staff member, I want a cancelled bill's challan number to be usable again, so that a voided entry does not block the real one.
8. As a staff member, I want to search by challan number regardless of capitals, so that I find a bill however I type it.

### Paper kind

9. As a staff member, I want no "Paper kind" choice on the form, so that I do not waste a step on something that never changes.
10. As a staff member, I want bills entered before this change to show their challan number without a paper kind, so that old and new bills look the same.
11. As an admin, I want old bills saved as "Bill" and as "Cash memo" merged into the one challan series without losing any, so that history is kept.
12. As an admin, I want the change refused if two old posted bills would end up with the same challan number, so that the uniqueness rule is never silently broken.

### Vehicles

13. As a staff member, I want no vehicle field on the bill form, so that the form is shorter.
14. As a staff member, I want no Vehicles page or menu entry, so that the app shows only what we use.
15. As a staff member, I want bill pages, versions and lists to show no vehicle, so that nothing refers to a removed feature.
16. As an admin, I want the backup file to no longer contain vehicles, so that it matches what the app holds.

### Dispatch lines with empties

17. As a staff member, I want each dispatch line to show Gas, Filled quantity and Empty returned quantity side by side, so that one line records what went out and what came back for that gas.
18. As a staff member, I want no fill-state choice on a dispatch line, so that filled is always filled and returned is always empty without my picking it.
19. As a staff member, I want to leave the empty quantity blank when nothing comes back, so that a plain delivery is as quick as before.
20. As a staff member, I want to leave the filled quantity blank when a customer only returns empties, so that a challan written just for empties can be entered.
21. As a staff member, I want a line with neither quantity to be refused (or ignored when it is an optional per-gas line), so that empty lines are not saved.
22. As a staff member, I want "+ One line per gas" to add lines with both quantities blank, so that I can fill in a whole challan quickly.
23. As a staff member, I want the totals under the lines to show filled sent and empties returned separately, so that I can check them against the paper.
24. As a staff member, I want a dispatch bill with empties to be saved in one step, so that one counter visit is one entry.

### What the empties do

25. As a staff member, I want empties on a challan to lower the customer's holding of that gas, so that the holding is what they really have. (Holding 10, receive 10 filled and return 5 empty: holding becomes 15.)
26. As a staff member, I want empties on a challan to clear the customer's pending cylinders of that gas on their oldest dispatch bills and opening stock first, so that days out stay correct without my choosing bills.
27. As a staff member, I want empties never to clear the challan they are written on, so that cylinders do not come back on the bill that sent them.
28. As a staff member, I want empties to clear only bills dated on or before the challan, so that cylinders never come back before they left.
29. As a staff member, I want an earlier dispatch bill dated the same day as the challan to be clearable, so that two visits on one day work.
30. As a staff member, I want empties beyond everything the customer has pending for that gas to be saved as an unmatched return, so that shop stock matches what is physically there.
31. As a staff member, I want a customer with nothing pending to be able to return empties on a challan, all as unmatched, so that unexpected returns are still recorded.
32. As a staff member, I want empties on a challan to add to the shop's empty stock, so that the shop's count is right.
33. As a staff member, I want the save to work out the oldest-first matching when it saves, even if a colleague saved a return a moment earlier, so that no bill is ever over-returned.

### Seeing the empties

34. As a staff member, I want a dispatch bill's page to show its Empty returned quantity per gas, so that I can read back the whole challan.
35. As a staff member, I want a dispatch bill's page to show which earlier bills its empties cleared, and how many went unmatched, so that I can answer a customer's question.
36. As a staff member, I want an earlier dispatch bill's page to list each return against it as "on challan #N" with its date and quantity, so that I know when and on which paper its cylinders came back.
37. As a staff member, I want the bill list to show filled sent and empties returned for a dispatch bill, so that I can scan a day's challans.
38. As a staff member, I want the stock card to show a challan's empties as a return, with the bill each was matched to, so that I can settle a dispute.
39. As a staff member, I want the dashboard's today's returns to count empties written on challans, so that the day's figures are complete.
40. As a staff member, I want the Pending returns report, overdue figures and days out to reflect empties on challans, so that follow-up lists are right.
41. As a staff member, I want the party report and holdings to reflect empties on challans, so that every figure agrees.

### Correcting and cancelling

42. As an admin, I want to correct a challan's filled or empty quantities, gases, customer or date, so that a typing mistake is fixed in place.
43. As an admin, I want a corrected challan's empties matched again oldest first, as if newly saved, so that pending counts follow the correction.
44. As an admin, I want a correction refused, with links to the bills in the way, when it would break returns or write-offs already matched to the challan's filled cylinders, so that history is never contradicted.
45. As an admin, I want cancelling a challan to cancel its empties too, so that those cylinders become pending again on the bills they had cleared.
46. As an admin, I want cancelling a challan refused, as today, when returns or write-offs are matched to its filled cylinders, so that I fix those first.
47. As an admin, I want a corrected challan's earlier version, including its empties, kept readable, so that I can see what changed.

### Receive empties removed

48. As a staff member, I want no Receive empties screen or menu entry, so that there is one place to record returns: the challan.
49. As a staff member, I want the Unmatched returns list to include unmatched empties from challans, so that they get resolved.
50. As a staff member, I want to match an unmatched return, from a challan or from before this change, to an eligible dispatch bill, so that I can fix it after the missing challan is entered.
51. As a staff member, I want returns recorded before this change to stay viewable and cancellable, so that history is kept.
52. As a staff member, I want a cylinder that comes back filled or defective to be entered as empty on the challan, then a defective one written off from the shop, so that there is still a way to record it.

## Implementation Decisions

- **Glossary language.** Use Challan number, Dispatch bill, Return, Allocation, Pending, Unmatched return, Holding, as now defined in the glossary. "Bill number" remains the generic name of a bill's number; on the agency's own paper it is the challan number.
- **Challan number, no paper kind.** The paper kind enum and column are removed. The uniqueness rule becomes: no two posted bills of the agency's own paper (dispatch, send to refiller) share a number, case-insensitively, in any year; cancelling frees the number. A migration drops the paper-kind index and adds the new partial unique index. It fails if any clash exists; on 6 December 2026 the live database had none. The number-use lookup the form uses to warn takes only a number. Shared schemas, names and API responses drop `paperKind`. Display labels say "Challan No" for dispatch and send to refiller.
- **Vehicles removed.** The vehicle model, the bill's vehicle reference, the vehicles routes and service, shared vehicle schemas, the Vehicles page and its nav entry, and vehicle display on bill pages, versions and lists are deleted. A migration drops the column and the table. The backup file no longer includes vehicles. A backup taken before this change should still restore, with its vehicles ignored.
- **How a challan's empties are stored.** A dispatch bill's empties are stored as a companion return from the customer, linked to the dispatch bill it was written on. It is one return per challan, with a line per gas, all empty. Pending, unmatched, stock, holdings, stock card and reports already understand returns and allocations, so they work unchanged. The companion return is created, re-matched and cancelled only through its dispatch bill; it cannot be corrected or cancelled on its own. Where a return is shown, it is labelled with its challan ("on challan #N", linking to the dispatch bill) rather than a generated RET number. Returns from before this change keep their RET numbers and slip numbers.
- **Matching.** When a challan with empties is saved, each gas's empty quantity is matched to the customer's lines of that gas with pending cylinders on dispatch bills and opening stock dated on or before the challan, excluding the challan itself, oldest first. Oldest means by date, then by when entered, which is the existing oldest-first split order. The remainder is a single unmatched quantity for that gas. Matching runs inside the save's transaction against current pending, so a concurrent save cannot over-return a bill.
- **Dispatch API contract.** A new or corrected dispatch bill carries lines of `{ gasId, filled, empty }`, both non-negative whole numbers with at least one above zero. A gas may appear on more than one line; quantities of one gas are combined when matching. The response reports the dispatch bill plus its return: per gas, the empty quantity, the allocations (bill, number, quantity) and the unmatched quantity. Dispatch lines no longer take a fill state; the filled part is stored with fill state filled.
- **Correcting a challan.** Correcting replaces the challan's companion return: the old one's allocations are dropped and the empties are matched again from scratch at the corrected date and customer. The existing protection still applies to the challan's filled lines, so a correction that would leave less sent than has been returned or written off against it is refused with links. The revision kept for the earlier version includes its empties.
- **Cancelling a challan.** Cancelling a dispatch bill also cancels its companion return with the same reason, restoring pending on the bills it cleared. It is refused, as today, while returns or write-offs are matched to the challan's filled cylinders.
- **Receive empties removed.** The web screen for receiving empties, its menu entry, the per-bill split and closed-bills helpers that only it uses, and the API endpoint for saving a received return are removed. Kept: the pending-returns report, the unmatched returns list and the match action, viewing and cancelling past returns, and customer write-offs, which still use the pending list.
- **Other bill types are unchanged.** Send to refiller, return from refiller, add cylinders and write-off keep one fill state and quantity per line (send to refiller loses only paper kind and vehicle).
- **Web form.** For dispatch, the line editor shows Gas | Filled | Empty returned with no fill-state select. Totals show Filled, Empty returned and Total. The bill page and bill list show both quantities for dispatch bills. After saving, the bill page shows what the empties cleared and anything unmatched.

## Testing Decisions

- **One seam: the API over HTTP**, through the existing test agency helper (start an agency, add parties, enter, dispatch, correct, cancel, view bills, pending, unmatched, report, figures). Tests assert only what the API returns: bills, pending rows, holdings, unmatched list, stock card and report figures. They do not assert table contents or internal functions.
- A good test states a counter scenario in domain terms and checks what a staff member would see. For example: "holding 10 across challans of 1 and 3 December; a challan sends 10 filled and takes back 5 empty; 1 December now has 1 pending, 3 December 4, holding 15."
- Cover:
  - oldest-first matching across dispatch bills and opening stock
  - same-day earlier bills
  - never clearing the challan itself
  - excess going unmatched
  - a customer with nothing pending
  - empty-only and filled-only challans
  - several lines of one gas
  - a line with neither quantity refused
  - concurrent saves not over-returning
  - correction re-matching, including a changed customer or date
  - correction refused when it breaks matched returns
  - cancel restoring pending
  - cancel refused while returns are matched
  - unmatched challan empties listed and matchable
  - stock card, dashboard and report counting challan empties as returns
  - challan number uniqueness across dispatch and send to refiller, freed by cancelling
  - number-use lookup without paper kind
  - no vehicle anywhere in bill responses
  - backup without vehicles
- Prior art to follow: the dispatches, returns, pending-returns, bill-numbers, correct-bills, cancel-bills, stock-card, party-list-report and backup tests. Tests that exercise Receive empties or vehicles are rewritten to record returns on challans, or deleted with their feature. The vehicles test file goes.
- The web form has no test seam. It is checked by hand in a browser: Challan No label, no paper kind or vehicle, the three-column dispatch lines, totals, and the bill page after saving.

## Out of Scope

- Recording filled or defective cylinders returned by a customer; they are entered as empty and a defective one is written off from the shop.
- Choosing by hand which earlier challans a challan's empties clear.
- Taking back cylinders on a send to refiller or a return from refiller.
- Renaming numbers on bills that are numbered automatically, or the refiller's slip number.
- Printing challans.
- Any tracking of vehicles, drivers or deliveries.

## Further Notes

- The deployed trial database holds dummy data, so the migrations run there without real data at risk. They should still be checked against it first: no challan-number clashes existed on 6 December 2026.
- A decision record for "returns are written on the challan and matched oldest first, with no separate return screen" was offered and is not yet written. Write it if the user agrees.
