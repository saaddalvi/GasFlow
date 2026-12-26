# 10: Stop defaulting to the first company

**What to build:** The database stops putting a party with no company into Company A. That default exists only so that the API still running during the first deployment can go on adding parties. Once the new API is live nothing needs it, and it would hide a mistake. See `.scratch/companies/spec.md`.

**Don't push this together with ticket 01.** Both migrations would then run before the new API takes over, and adding a party would fail for those few minutes.

**Blocked by:** 01, deployed and running live

**Status:** done

- [x] The project owner has confirmed that the API from ticket 01 is live.
- [x] A migration drops the default from the party's company and changes nothing else.
- [x] A party inserted with no company is refused by the database.
- [x] The seed and all tests pass on a new database.

## Comments

- The project owner confirmed on 27 December 2026 that the API is live on Render, at `fba0b54`, which includes ticket 01.
- Checked on a copy of the development database too: the migration changes only the default, and no rows.
