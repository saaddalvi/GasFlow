"use client";

import { billNumberUseQuerySchema, billNumberUseSchema, type NumberUser } from "@gasflow/shared";
import Link from "next/link";
import { CheckboxField, Field } from "@/components/fields";
import { formatDate } from "@/lib/dates";
import { billPath, NEW_BILL_PATH } from "@/lib/routes";
import { useLookup } from "@/lib/use-lookup";

/** Posted dispatch bills that already have a challan number, as the server refused it. */
export interface RefusedRepeat {
  number: string;
  bills: NumberUser[];
}

/**
 * The other posted dispatch bills that have the number typed, which staff must confirm
 * a repeat of. None while the number is free, or is the bill being corrected's own saved
 * number, or while the answer is not in. Until the lookup answers, what the server
 * last refused for the same number stands in.
 */
export function useEarlierBills(
  number: string,
  askAgain: number,
  /** The bill being corrected, whose own number is no cause for confirmation. */
  ownBill: { id: string; number: string } | undefined,
  refused: RefusedRepeat | undefined,
): NumberUser[] {
  const query = billNumberUseQuerySchema.safeParse({ number });
  const typed = query.data?.number;
  const own = typed !== undefined && typed === ownBill?.number;
  const answer = useLookup(
    query.data && !own
      ? `${NEW_BILL_PATH}/number-use?${new URLSearchParams(query.data).toString()}`
      : null,
    billNumberUseSchema,
    askAgain,
  );
  if (typed === undefined || own) return [];
  const bills = answer?.data?.usedBy ?? (refused?.number === typed ? refused.bills : []);
  return bills.filter((bill) => bill.id !== ownBill?.id);
}

/** The challan number, with a confirmation to ask for while a number already used is typed. */
export function ChallanNumberField({
  number,
  onNumber,
  earlierBills,
  confirmed,
  onConfirmed,
}: {
  number: string;
  onNumber: (number: string) => void;
  earlierBills: NumberUser[];
  confirmed: boolean;
  onConfirmed: (confirmed: boolean) => void;
}) {
  const repeated = earlierBills.length > 0;

  return (
    <div>
      <Field
        label="Challan No"
        required
        autoComplete="off"
        value={number}
        aria-invalid={repeated && !confirmed}
        onChange={(event) => onNumber(event.target.value)}
      />
      <div aria-live="polite" className="empty:hidden">
        {repeated && (
          <div className="mt-1 space-y-1 text-sm text-rose-700">
            <EarlierBills number={number.trim()} bills={earlierBills} />
            <CheckboxField
              label="Yes, this is a repeat of the number"
              checked={confirmed}
              onChange={(event) => onConfirmed(event.target.checked)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Names the earlier bills, and asks whether this is a repeat of the number. */
function EarlierBills({ number, bills }: { number: string; bills: NumberUser[] }) {
  const [bill] = bills;
  if (bills.length === 1 && bill) {
    return (
      <p>
        Challan {number} is already on a bill for {bill.customer.name}, {formatDate(bill.date)}.{" "}
        <ViewLink bill={bill} /> Is this a repeat of the number?
      </p>
    );
  }
  return (
    <>
      <p>Challan {number} is already on these bills. Is this a repeat of the number?</p>
      <ul className="list-inside list-disc">
        {bills.map((bill) => (
          <li key={bill.id}>
            {bill.customer.name}, {formatDate(bill.date)}. <ViewLink bill={bill} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** In a new tab, so that the bill being entered is not lost. */
function ViewLink({ bill }: { bill: NumberUser }) {
  return (
    <Link href={billPath(bill.id)} target="_blank" className="underline">
      View it<span className="sr-only"> in a new tab</span>
    </Link>
  );
}
