# 01: Save a confirmed repeat of a challan number

**What to build:** A dispatch bill may now take a challan number that another posted dispatch bill already has, but only when the request says the repeat is confirmed. Without confirmation the API refuses it with an error of its own that lists each earlier bill (id, date, customer), so a client can show them. This holds when creating a dispatch bill and when correcting one to a different number. Correcting a bill that keeps its number never asks, even if the number is shared. A cancelled bill's number never counts. The check that tells a client, while the number is typed, whether it is in use now answers with every posted dispatch bill that has the number, and still leaves out the bill being corrected. Returns, matches and write-offs keep pointing at dispatch bills by id, so they stay correct when two share a number. See `.scratch/repeating-challan-numbers/spec.md` and ADR 0004.

The migration drops the unique index on challan number among posted dispatch bills and adds a plain index in its place. It changes no rows.

**Blocked by:** None (can start immediately)

**Status:** superseded by .scratch/repeating-challan-numbers-unconfirmed/spec.md

- [ ] A new dispatch bill with a number used by a posted dispatch bill is refused without confirmation, and the refusal lists every earlier bill with its date and customer.
- [ ] The same bill saves when the request confirms the repeat, and both bills then exist.
- [ ] Confirming a number that is free saves normally.
- [ ] Correcting a bill to a number another posted dispatch bill has is refused without confirmation and saves with it. Correcting without changing a shared number needs no confirmation.
- [ ] A cancelled bill's number needs no confirmation.
- [ ] An add cylinders or write-off number does not trigger the refusal.
- [ ] The number-use route lists every posted dispatch bill with the number, and leaves out the bill being corrected when told to.
- [ ] A return written on one of two same-numbered challans counts against that dispatch only.
- [ ] The old "Challan number N is already in use." message is gone. Existing bill number, correct, cancel and pending tests now expect the unconfirmed-repeat refusal or save with confirmation.
- [ ] The migration runs on a copy of a database holding bills with every bill unchanged, and a repeat can then be saved.
- [ ] Typecheck, lint and the API tests pass.
