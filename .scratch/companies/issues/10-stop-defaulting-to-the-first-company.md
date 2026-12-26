# 10: Stop defaulting to the first company

**What to build:** The database stops putting a party with no company into Company A. That default exists only so that the API still running during the first deployment can go on adding parties. Once the new API is live nothing needs it, and it would hide a mistake. See `.scratch/companies/spec.md`.

**Don't push this together with ticket 01.** Both migrations would then run before the new API takes over, and adding a party would fail for those few minutes.

**Blocked by:** 01, deployed and running live

**Status:** needs-info

- [ ] The project owner has confirmed that the API from ticket 01 is live.
- [ ] A migration drops the default from the party's company and changes nothing else.
- [ ] A party inserted with no company is refused by the database.
- [ ] The seed and all tests pass on a new database.
