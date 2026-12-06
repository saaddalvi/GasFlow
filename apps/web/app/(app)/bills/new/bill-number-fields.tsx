"use client";

import { billNumberUseQuerySchema, billNumberUseSchema, type NumberUser } from "@gasflow/shared";
import Link from "next/link";
import { Field } from "@/components/fields";
import { formatDate } from "@/lib/dates";
import { billPath, NEW_BILL_PATH } from "@/lib/routes";
import { useLookup } from "@/lib/use-lookup";

/** The challan number, with a warning while a number already used is typed. */
export function ChallanNumberField({
  number,
  onNumber,
  askAgain,
  ownBillId,
}: {
  number: string;
  onNumber: (number: string) => void;
  /** Changes when the number should be looked up again. */
  askAgain: number;
  /** The bill being corrected, whose own number is no cause for warning. */
  ownBillId?: string;
}) {
  const query = billNumberUseQuerySchema.safeParse({ number });
  const usedBy = useNumberUse("number-use", query.data, askAgain, ownBillId);

  return (
    <NumberField label="Challan No" number={number} onNumber={onNumber} usedBy={usedBy}>
      Challan number {query.data?.number} is already used, on a bill
    </NumberField>
  );
}

/**
 * The other posted bill that has the number asked about, if the answer is in and
 * there is one.
 */
function useNumberUse(
  question: "number-use",
  query: Record<string, string> | undefined,
  askAgain: number,
  ownBillId: string | undefined,
) {
  const answer = useLookup(
    query ? `${NEW_BILL_PATH}/${question}?${new URLSearchParams(query).toString()}` : null,
    billNumberUseSchema,
    askAgain,
  );
  // Until the form asks for a confirmation, it warns of the first other bill.
  return answer?.data?.usedBy.find((bill) => bill.id !== ownBillId);
}

/** A box for a bill's number, warning of the bill that already has it. */
function NumberField({
  label,
  number,
  onNumber,
  usedBy,
  children,
}: {
  label: string;
  number: string;
  onNumber: (number: string) => void;
  usedBy: NumberUser | undefined;
  /** The start of the warning, which goes on to give the bill's date. */
  children: React.ReactNode;
}) {
  return (
    <div>
      <Field
        label={label}
        required
        autoComplete="off"
        value={number}
        aria-invalid={Boolean(usedBy)}
        onChange={(event) => onNumber(event.target.value)}
      />
      <p aria-live="polite" className="mt-1 text-sm text-rose-700 empty:hidden">
        {usedBy && (
          <>
            {children} dated {formatDate(usedBy.date)}.{" "}
            {/* In a new tab, so that this bill is not lost. */}
            <Link href={billPath(usedBy.id)} target="_blank" className="underline">
              View it<span className="sr-only"> in a new tab</span>
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
