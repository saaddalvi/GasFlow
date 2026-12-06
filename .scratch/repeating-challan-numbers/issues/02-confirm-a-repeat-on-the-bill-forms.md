# 02: Confirm a repeat on the New bill and Correct forms

**What to build:** When staff type a challan number that is already on a posted dispatch bill, the form shows that bill (its date and customer, every one if there are several) and asks them to confirm that this is a genuine repeat, instead of saying the number is already used. The bill cannot be saved until they confirm. Changing the number clears the confirmation. A number that is free saves with no extra step. On the Correct form, the check is skipped while the number is the bill's own saved number. If the server refuses an unconfirmed repeat when saving, for example because another bill took the number meanwhile, the form shows the confirmation then. See `.scratch/repeating-challan-numbers/spec.md`.

The wording names the earlier bill plainly, for example: "Challan 1234 is already on a bill for Asha Traders, 12 Mar 2024. Is this a repeat of the number?"

**Blocked by:** 01

**Status:** superseded by .scratch/repeating-challan-numbers-unconfirmed/spec.md

- [ ] Typing a used number on New bill shows the earlier bills and a way to confirm the repeat, and Save is blocked until it is confirmed.
- [ ] Confirming and saving creates the bill with the repeated number.
- [ ] Editing the number clears the confirmation.
- [ ] A free number shows no warning and saves as before.
- [ ] Correct leaves the bill's own number alone, with no warning, and asks for confirmation when the number is changed to a used one.
- [ ] A refusal from the server for an unconfirmed repeat shows the confirmation on the form with the earlier bills.
- [ ] Checked by hand in the browser: New bill and Correct, with one and with several earlier bills.
- [ ] Typecheck and lint pass.
