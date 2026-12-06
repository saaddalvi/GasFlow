# 03: Show the date on a shared challan number

**What to build:** Wherever a bill is called "Challan 1234", staff see its date as well, as "Challan 1234 · 12 Mar 2024", when more than one posted dispatch bill has that number, so they can tell which they mean. A number used once reads as it does today. The places are the bill list and bill pages, the pending list, returns written on a challan ("on challan #1234"), unmatched returns, the stock card and the reports that list bills. It is worked out from the posted dispatch bills when the screen is built, so cancelling one of two bills that share a number makes the other read without a date. A challan reference carries the dispatch's date for this. Searching or filtering by challan number finds every bill that has it. See `.scratch/repeating-challan-numbers/spec.md`.

**Blocked by:** 01

**Status:** superseded by .scratch/repeating-challan-numbers-unconfirmed/spec.md

- [ ] Two posted dispatch bills sharing a number each show their date in the bill list, the pending list and return references. A bill with a number used once does not.
- [ ] Cancelling one of the two removes the date from the other's reference.
- [ ] A return written on one of two same-numbered challans names that dispatch with its date.
- [ ] Searching by challan number returns every bill with it.
- [ ] The stock card, unmatched returns and the other reports that name a challan follow the same rule.
- [ ] Checked by hand in the browser on the bill list, pending list and a return.
- [ ] Typecheck, lint and the API tests pass.
