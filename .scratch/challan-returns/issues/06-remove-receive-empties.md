# 06: Remove Receive empties

**What to build:** Every return is now written on a challan, so the Receive empties screen goes. Its menu entry goes too, along with its endpoint for saving a received return and the split and closed-bills helpers that only it used. Kept: the Unmatched returns list and matching an unmatched return to a dispatch bill, the Pending returns report, customer write-offs, and viewing and cancelling returns recorded before this change. See the spec: `.scratch/challan-returns/spec.md`, user stories 48 to 52.

**Blocked by:** 03: Dispatch lines take back empties.

**Status:** done, except the hand check in a browser

- [x] The Receive empties screen and its nav entry are removed, and its route no longer exists
- [x] The API no longer accepts a received return from a customer
- [x] Helpers used only by Receive empties are removed; the pending list used by customer write-offs and the pending returns report stays
- [x] The Unmatched returns list and its match action still work, for both old returns and challan empties
- [x] Returns recorded before this change are still viewable and cancellable
- [x] API tests and the test agency helper that recorded returns through Receive empties now record them on challans, or are deleted with the feature; all API tests pass
- [ ] Checked by hand in a browser: no Receive empties in the menu; unmatched returns can still be matched
