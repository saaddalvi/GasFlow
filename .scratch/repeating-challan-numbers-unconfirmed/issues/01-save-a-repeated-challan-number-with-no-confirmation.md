# 01: Save a repeated challan number with no confirmation

**What to build:** A dispatch bill saves with a challan number that another dispatch bill already has, with no warning, confirmation or refusal. This holds when creating a bill and when correcting one to a different number, from the bill forms and from the API. The "repeat confirmed" flag, the refusal for an unconfirmed repeat and the route the form called while the number was typed are removed. The challan number field on the new and correct forms is a plain field: it shows no earlier bills, has no confirmation control and never blocks saving. A request that still sends the old flag succeeds and the value is ignored. ADR 0004 is edited in place to say a repeat is allowed with no confirmation, keeping the point that the database does not guarantee unique numbers and that nothing may identify a bill by its challan number alone. See `.scratch/repeating-challan-numbers-unconfirmed/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] A new dispatch bill with a number already on a posted dispatch bill saves with no confirmation, and both bills exist.
- [x] Correcting a bill to a number another posted dispatch bill has saves with no confirmation.
- [x] A create or correct request that still sends the old confirmation flag succeeds.
- [x] The unconfirmed-repeat refusal, the confirmation flag and the number-lookup route no longer exist in the API or the shared request and refusal types.
- [x] The challan number field on the new bill and correct forms shows no warning or confirmation, makes no lookup call, and saving is never blocked by the number.
- [x] A challan number that is not a repeat saves exactly as before.
- [x] ADR 0004 reads as a repeat allowed with no confirmation.
- [x] The tests for the refusal, the confirmed repeat and the lookup route are replaced by tests that a repeat saves on create and on correct.
