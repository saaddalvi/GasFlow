# 03: Dispatch lines take back empties

**What to build:** Each line of a dispatch bill reads **Gas | Filled | Empty returned**, with no fill-state choice. Saving the challan sends the filled cylinders to the customer and records the empties as that challan's return. The empties clear the customer's pending cylinders of that gas on their oldest dispatch bills and opening stock dated on or before the challan, never the challan itself. Anything beyond what is pending is saved as an unmatched return. Holdings, pending, days out and shop stock all follow. The challan's page shows its empties, what they cleared and anything unmatched. See the spec: `.scratch/challan-returns/spec.md`, user stories 17 to 34 and the Implementation Decisions on storage, matching and the dispatch API contract.

**Blocked by:** 02: One challan number series (to keep the shared form, bill code and migrations in order).

**Status:** ready-for-agent

- [ ] A dispatch line takes a filled and an empty quantity, each a whole number of zero or more, at least one above zero; dispatch lines no longer take a fill state
- [ ] A challan may have only filled cylinders, only empties, or both; several lines of one gas are combined when matching
- [ ] The empties are stored as a return from the customer linked to the challan, all empty, one per challan
- [ ] Empties are matched oldest first (by date, then when entered) to lines with pending cylinders on dispatch bills and opening stock dated on or before the challan, including earlier ones the same day, excluding the challan itself
- [ ] Empties beyond what is pending for that gas are saved as an unmatched return and appear in the Unmatched returns list, where they can be matched later
- [ ] Matching runs inside the save against current pending, so two saves at once never over-return a bill
- [ ] Example holds: a customer holding 10 oxygen (6 on 1 December, 4 on 3 December) gets 10 filled and returns 5 empty, leaving 1 and 4 pending on those bills, a holding of 15 and 5 more empties at the shop
- [ ] The save response and the challan's page report, per gas, the empty quantity, the bills it cleared with quantities, and any unmatched quantity
- [ ] The form shows Gas | Filled | Empty returned for dispatch, "+ One line per gas" adds lines with both blank, and the totals show Filled, Empty returned and Total; other bill types keep their single fill state and quantity
- [ ] API tests cover every case in the spec's Testing Decisions that concern saving: oldest first, same day, never itself, excess unmatched, nothing pending, empty-only, filled-only, several lines of one gas, a line with neither quantity refused, concurrent saves
- [ ] Checked by hand in a browser: entering the example above and reading the challan's page
