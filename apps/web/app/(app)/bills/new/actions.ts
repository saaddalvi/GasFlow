"use server";

import {
  billSchema,
  partySchema,
  type NewBill,
  type NewCustomerWriteOff,
  type NewParty,
  type Party,
} from "@gasflow/shared";
import { sendChange, type Outcome } from "@/lib/api";
import { billPath } from "@/lib/routes";

// What the New bill screen asks for. The API checks every value.

/** Saves a new bill, once however often the submission is sent. */
export async function saveBill(bill: NewBill, submissionId: string): Promise<Outcome> {
  return sendChange("POST", "/api/bills", { ...bill, submissionId }, showSaved);
}

/** Writes off a customer's cylinders against one of their bills, once as a new bill is. */
export async function saveCustomerWriteOff(
  writeOff: NewCustomerWriteOff,
  submissionId: string,
): Promise<Outcome> {
  return sendChange("POST", "/api/customer-write-offs", { ...writeOff, submissionId }, showSaved);
}

/** Adds a party without leaving the bill, and gives it back to be chosen. */
export async function addParty(party: NewParty): Promise<Outcome & { added?: Party }> {
  let added: Party | undefined;
  const outcome = await sendChange("POST", "/api/parties", party, async (answer) => {
    added = partySchema.parse(await answer.json());
    return {};
  });
  return { ...outcome, added };
}

/** Where to go once a bill is saved, which the API answers with. */
async function showSaved(answer: Response): Promise<Outcome> {
  return { goTo: billPath(billSchema.parse(await answer.json()).id) };
}
