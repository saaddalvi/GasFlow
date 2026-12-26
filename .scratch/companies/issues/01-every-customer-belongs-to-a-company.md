# 01: Every customer belongs to a company

**What to build:** Companies exist, and every customer is in one. A migration creates "Company A" with a fixed id and puts every existing customer in it. The API lists companies for everyone, and lets only admins add, rename and delete them. A party and a bill say which company they belong to, and adding a party names its company. No screen changes yet: until ticket 07, the web app takes the first company by name as current, and sends it when a party is added. The test agency helper works in the first company and can add another. See `.scratch/companies/spec.md` and ADR 0005.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The migration creates the company table, with a case-insensitive unique name, and "Company A". It adds the party's company with an index and a foreign key that restricts deletion, fills in customers only, and only then sets a database default of Company A's id and adds a check that the shop has no company and every other party has one.
- [x] On a copy of a database that already has its shop, parties, bills, corrections and cancellations, every customer ends up in Company A and every figure is unchanged. A party then inserted without a company, as the running API does it, lands in Company A.
- [x] The seed creates "Company A" only when there is no company, gives the shop an explicit null company, and changes nothing when run again after a rename.
- [x] `GET /api/companies` lists companies by name, with how many parties each has, to any staff member.
- [x] Adding, renaming and deleting are refused to anyone but an admin. A blank name, or one that differs from another only in capitals, is refused.
- [x] Deleting is refused while the company has any party, active or not, and for the last company.
- [x] A party's response carries its company's id and name. A bill's carries its customer's company, or null for a shop bill, at the top level only.
- [x] A bill corrected before this change still opens, with its earlier versions.
- [x] Adding a party requires `companyId`. The party form and the new-party dialog on the bill form send it.
- [x] The README's layout notes describe companies and shop bills.
