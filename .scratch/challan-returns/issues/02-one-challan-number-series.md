# 02: One challan number series

**What to build:** The agency's own paper is a challan, with no paper kind. Dispatch bills and sends to a refiller ask for a **Challan No**, and every list, bill page, search and report shows it under that name. No two posted bills of the agency's own paper share a challan number in any year, whatever their type or capitals. Cancelling a bill frees its number. Existing bills of both paper kinds join the one series. See the spec: `.scratch/challan-returns/spec.md`, user stories 1 to 12.

**Blocked by:** 01: Remove vehicles (to keep the shared form, bill code and migrations in order).

**Status:** done

- [x] The form has no Paper kind choice; the number field is labelled "Challan No" for dispatch and send to refiller
- [x] A return from refiller still asks for the refiller's slip number, unchanged
- [x] Bill lists, bill pages, versions, search and reports say "Challan No" for dispatch and send to refiller
- [x] Saving is refused when another posted dispatch or send to refiller has the same number in any year, case-insensitively; a cancelled bill's number can be reused
- [x] The used-number warning on the form looks up a number alone and names the bill that has it
- [x] The paper kind is removed from the schema, shared types, API requests and responses; a migration replaces the per-paper-kind unique index with one across the agency's own paper, and fails if any posted clash exists (none did on 6 December 2026)
- [x] API tests for bill numbers, dispatches, refiller bills, corrections and cancellations are updated for the single series and pass
- [x] Checked by hand in a browser: Challan No label, no Paper kind, warning on a used number
