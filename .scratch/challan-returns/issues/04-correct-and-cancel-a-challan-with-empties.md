# 04: Correct and cancel a challan with empties

**What to build:** An admin can correct a challan's filled or empty quantities, gases, customer or date. Its empties are matched again from scratch, oldest first, as if newly saved. Cancelling a challan cancels its empties too, so the cylinders they had cleared become pending again. The existing protection still holds: a correction or cancellation that would break returns or write-offs matched to the challan's filled cylinders is refused, with links to the bills in the way. The challan's return cannot be corrected or cancelled on its own. See the spec: `.scratch/challan-returns/spec.md`, user stories 42 to 47.

**Blocked by:** 03: Dispatch lines take back empties.

**Status:** ready-for-agent

- [ ] Correcting a challan drops its return's matches and matches the corrected empties again at the corrected customer and date
- [ ] Correcting a challan to a different customer leaves the first customer's earlier bills pending again and clears the new customer's
- [ ] A correction is refused, with links, when it would leave less sent on the challan than has been returned or written off against it
- [ ] Cancelling a challan cancels its return with the same reason, and pending is restored on the bills it had cleared
- [ ] Cancelling a challan is refused, with links, while returns or write-offs are matched to its filled cylinders
- [ ] The challan's return is refused if corrected or cancelled directly, with a pointer to the challan
- [ ] The kept earlier version of a corrected challan includes its empties
- [ ] The correct-bill form shows and edits both quantities for a dispatch
- [ ] API tests cover re-matching, a changed customer or date, refusals and cancel restoring pending
