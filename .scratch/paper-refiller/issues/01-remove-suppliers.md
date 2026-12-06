# 01: Remove suppliers

**What to build:** Suppliers are no longer parties. Add cylinders records only the date, the gases and quantities, and notes, so an admin can write in the notes where the cylinders came from. Suppliers disappear from the Parties screen, the party pickers, new party, party pages and the offline backup. A migration deletes the existing supplier parties (dummy data) and clears the supplier from any Add cylinders bill that named one, so those bills keep counting. It then drops the supplier value from the party type. See `.scratch/paper-refiller/spec.md` and ADR 0003.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Add cylinders takes no supplier. The API refuses a supplier id on one.
- [x] Creating a supplier party through the API is refused.
- [x] Parties, the party pickers and the backup show no suppliers.
- [x] The migration deletes supplier parties, keeps their Add cylinders bills with no from party, and removes `supplier` from the party type.
- [x] API tests through the test agency helper cover the refusals and an Add cylinders bill without a supplier. Tests that used suppliers are updated.
- [x] Typecheck, lint and the API tests pass.
