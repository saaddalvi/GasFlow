# 05: Challan empties shown as returns everywhere

**What to build:** Wherever a return is shown, one written on a challan is labelled with that challan ("on challan #N", linking to it) in place of a generated RET number. An earlier dispatch bill's page lists each return against it that way, with its date and quantity. The bill list shows filled sent and empties returned for a dispatch bill. The stock card, dashboard (today's returns), pending returns report, party report and holdings all count challan empties as returns. See the spec: `.scratch/challan-returns/spec.md`, user stories 35 to 41.

**Blocked by:** 03: Dispatch lines take back empties.

**Status:** ready-for-agent

- [ ] An earlier dispatch bill's page lists returns from challans as "on challan #N" with date, quantity and a link to the challan
- [ ] The bill list shows filled and empty quantities for dispatch bills, and does not list a challan's return as a separate row
- [ ] The stock card shows a challan's empties as a return with the bill each was matched to, labelled by the challan
- [ ] The dashboard's today's returns, the pending returns report, overdue figures, party report and holdings include challan empties
- [ ] Returns from before this change keep their RET numbers and slip numbers
- [ ] API tests for the stock card, dashboard, bill list and reports cover challan empties
- [ ] Checked by hand in a browser: an earlier bill's page, the bill list and the stock card after a challan with empties
