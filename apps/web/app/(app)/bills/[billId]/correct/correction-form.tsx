"use client";

import type { Bill } from "@gasflow/shared";
import { useLastGiven } from "@/lib/use-last-given";
import { CylindersForm, type CylindersBill } from "../../add-or-write-off/cylinders-form";
import { BillForm, type FormBill, type FormChoices } from "../../new/bill-form";
import { OpeningStockCorrectionForm } from "./opening-stock-correction-form";

/** A bill that can be corrected, and what its form offers. */
export interface Correctable {
  bill: Bill;
  choices: FormChoices;
}

/**
 * The form for correcting a bill. Once up it stays, even if the bill can no longer
 * be corrected, so that a refusal can still be read.
 */
export function CorrectionForm({
  correctable,
  children,
}: {
  correctable: Correctable | null;
  /** Why there is no form, when there never has been one. */
  children: React.ReactNode;
}) {
  const shown = useLastGiven(correctable);
  if (!shown) {
    return children;
  }
  const { bill, choices } = shown;
  return bill.type === "opening_stock" ? (
    <OpeningStockCorrectionForm key={bill.id} bill={bill} gases={choices.gases} />
  ) : bill.type === "add_cylinders" || bill.type === "write_off" ? (
    <CylindersForm key={bill.id} companyId={null} bill={bill as CylindersBill} choices={choices} />
  ) : (
    // A return from a customer is never offered here, which leaves dispatch bills.
    <BillForm
      key={bill.id}
      companyId={bill.company?.id ?? null}
      bill={bill as FormBill}
      choices={choices}
    />
  );
}
