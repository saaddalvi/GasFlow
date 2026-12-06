# 02: Remove refillers

**What to build:** The agency keeps its refiller trade on paper, so refillers leave the app. There are no send to refiller or return from refiller bills, no refiller parties, no refiller slip numbers and no write-offs from a refiller. Cylinders away at the refiller count as at the shop. Every report and screen stops showing refiller figures: the stock report, the dashboard (cylinder figures and today's movements), the day ledger, the balance register, the stock card, holdings, Parties, opening stock (the shop and customers only) and the backup. Challan numbers are unique among posted dispatch bills only. See `.scratch/paper-refiller/spec.md` and ADR 0003.

The migration, in one transaction:
1. Deletes the allocations, revisions and lines of bills of the two refiller types, and of any bill naming a refiller.
2. Deletes those bills, then the refiller parties.
3. Drops the slip-number-per-refiller index.
4. Recreates the challan-number index over dispatch bills only.
5. Removes the two bill types and the `refiller` party type, updating any check that names them.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The New bill form no longer offers send to refiller or return from refiller. Write-off is from the shop or a customer.
- [x] The API refuses creating a refiller, saving either refiller bill type, and a write-off from a refiller.
- [x] The route that checks a refiller slip number is removed.
- [x] Stock report, dashboard, day ledger, balance register, stock card, holdings, Parties, opening stock and backup show no refillers or refiller totals.
- [x] A challan number may match an Add cylinders or write-off number, but not another posted dispatch's.
- [x] The migration runs cleanly on a database holding refiller data. Afterwards the shop's and customers' figures are what they were, apart from cylinders that only refiller bills had moved.
- [x] The refiller bills test file and refiller-only cases are deleted. Figures in tests no longer include a refiller total.
- [x] Typecheck, lint and the API tests pass.
