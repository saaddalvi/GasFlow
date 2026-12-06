# 02: Show a challan as just its number everywhere

**What to build:** "Challan 1234" reads as just the number on every screen and report, whether or not another posted dispatch bill shares it. A challan reference no longer carries the dispatch's date or a marker for a shared number, and the work that computed the marker when screens and reports were built is gone. This covers the bill list, bill pages, returns written on a challan, unmatched returns, the stock card, and the pending, unmatched and party reports. Searching or filtering by challan number still finds every bill with that number, and returns and matches stay on the right bill when two bills share a number. See `.scratch/repeating-challan-numbers-unconfirmed/spec.md`.

**Blocked by:** 01

**Status:** done

- [x] With two posted dispatch bills sharing a number, the bill list, bill pages, returns, unmatched returns, stock card and the pending, unmatched and party reports name the challan as just its number.
- [x] A challan reference carries no date and no shared-number marker.
- [x] Searching or filtering by the shared number returns both bills.
- [x] A return written or matched on one of two bills that share a number lands on that bill, and pending and holdings stay correct.
- [x] A number used by one bill reads exactly as before.
- [x] The tests of the date and shared marker, including the shared-challan-numbers test file, are deleted or reduced to the cases that still hold.
