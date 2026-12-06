"use client";

import {
  checkInput,
  FILL_STATES,
  newBillSchema,
  newCustomerWriteOffSchema,
  WRITE_OFF_REASONS,
  WRITE_OFF_REASON_NAMES,
  FILL_STATE_NAMES,
  BILL_TYPE_NAMES,
  type Bill,
  type FillState,
} from "@gasflow/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { BillDateField } from "@/components/bill-date-field";
import { buttonStyles } from "@/components/button-styles";
import { SelectField, TextAreaField } from "@/components/fields";
import {
  asFormLines,
  asNewLines,
  blankLine,
  LineList,
  nextKey,
  type FormLine,
} from "@/components/line-fields";
import { LoadError } from "@/components/load-error";
import type { Outcome } from "@/lib/api";
import { holdEnter } from "@/lib/hold-enter";
import { billPath, BILLS_PATH } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";
import { CustomerPicker } from "../../returns/lookup/customer-picker";
import { correctBill } from "../actions";
import type { FormChoices } from "../new/bill-form";
import { saveBill, saveCustomerWriteOff } from "../new/actions";
import type { ChosenParty } from "../new/party-picker";
import { WrittenOffCylinders } from "../new/written-off-cylinders";

/** The types of bill this form enters. */
type CylindersType = "add_cylinders" | "write_off";

const CYLINDERS_TYPES: CylindersType[] = ["add_cylinders", "write_off"];

/** What each line shows until a fill state is chosen for it. */
const DEFAULT_FILL_STATES: Record<CylindersType, FillState> = {
  add_cylinders: "empty",
  write_off: "defective",
};

/** An Add cylinders or Write-off bill, to be corrected on this form. */
export type CylindersBill = Bill & { type: CylindersType };

/**
 * Where a write-off can be from. A customer's is entered against one of their bills,
 * rather than as lines, and is never corrected.
 */
type WrittenOffFrom = "shop" | "customer";

export function CylindersForm({
  choices,
  bill,
}: {
  choices: FormChoices | null;
  /** The bill being corrected, whose type stays. Left out for a new one. */
  bill?: CylindersBill;
}) {
  const shown = useLastGiven(choices);

  return shown ? (
    <Form choices={shown} bill={bill} />
  ) : (
    <LoadError>
      The form could not be loaded. Check that the API is running, then reload the page.
    </LoadError>
  );
}

function Form({
  choices: { startDate, today, gases },
  bill,
}: {
  choices: FormChoices;
  bill?: CylindersBill;
}) {
  const router = useRouter();
  const [type, setType] = useState<CylindersType>(bill?.type ?? "add_cylinders");
  const [date, setDate] = useState(bill?.date ?? today);
  // A saved write-off is always from the shop.
  const [writtenOffFrom, setWrittenOffFrom] = useState<WrittenOffFrom>("shop");
  const [customer, setCustomer] = useState<ChosenParty | null>(null);
  const [lines, setLines] = useState(() => (bill ? asFormLines(bill.lines) : [blankLine(1)]));
  // How many saves have been turned down, each of which may mean that less is
  // pending than was listed.
  const [refusals, setRefusals] = useState(0);
  const defaultFillState = DEFAULT_FILL_STATES[type];
  const fromCustomer = type === "write_off" && writtenOffFrom === "customer";

  async function submit(form: FormData): Promise<Outcome> {
    const outcome = fromCustomer ? await submitWriteOff(form) : await submitLines(form);
    if (outcome.error) setRefusals((count) => count + 1);
    return outcome;
  }

  async function submitWriteOff(form: FormData): Promise<Outcome> {
    const { data, problem } = checkInput(newCustomerWriteOffSchema, {
      customerId: customer?.id ?? "",
      // Absent while the pending cylinders are not listed.
      billId: form.get("billId") ?? "",
      gasId: form.get("gasId") ?? "",
      quantity: Number(form.get("quantity")),
      writeOffReason: form.get("writeOffReason"),
      date,
      notes: form.get("notes"),
    });
    return data ? saveCustomerWriteOff(data) : { error: problem };
  }

  async function submitLines(form: FormData): Promise<Outcome> {
    // The check leaves out whatever is no part of a bill of this type.
    const { data, problem } = checkInput(newBillSchema, {
      type,
      date,
      writeOffReason: form.get("writeOffReason"),
      notes: form.get("notes"),
      lines: asNewLines(lines, defaultFillState),
    });
    if (!data) {
      return { error: problem };
    }
    return bill ? correctBill(bill.id, data) : saveBill(data);
  }

  /** Adds a line for each gas that has none, in place of any left wholly blank. */
  function addEveryGas() {
    const kept = lines.filter((line) => line.gasId || line.quantity);
    const listed = new Set(kept.map((line) => line.gasId));
    const first = nextKey(lines);
    const added = gases
      // A retired gas is here only for a bill that already has it.
      .filter((gas) => gas.active && !listed.has(gas.id))
      .map((gas, index) => ({ ...blankLine(first + index), gasId: gas.id, optional: true }));
    if (added.length > 0) setLines([...kept, ...added]);
  }

  return (
    <div className="max-w-3xl">
      <section onKeyDown={holdEnter} className="rounded-xl border border-slate-200 bg-white p-5">
        <ActionForm
          action={submit}
          submitLabel={bill ? "Save correction" : "Save bill"}
          onCancel={() => router.push(bill ? billPath(bill.id) : BILLS_PATH)}
        >
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            {/* A saved bill keeps its type. */}
            {!bill && (
              <SelectField
                label="Type"
                required
                value={type}
                onChange={(event) => setType(event.target.value as CylindersType)}
              >
                {CYLINDERS_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {BILL_TYPE_NAMES[option]}
                  </option>
                ))}
              </SelectField>
            )}
            <BillDateField startDate={startDate} value={date} onChange={setDate} />
            {type === "write_off" && (
              <SelectField
                label="Written off from"
                required
                value={writtenOffFrom}
                onChange={(event) => setWrittenOffFrom(event.target.value as WrittenOffFrom)}
              >
                <option value="shop">The shop</option>
                {/* No saved write-off can be corrected to be from a customer. */}
                {!bill && <option value="customer">A customer</option>}
              </SelectField>
            )}
            {fromCustomer && (
              // Only a customer with cylinders pending has any to write off, so no
              // new one is offered.
              <CustomerPicker chosen={customer} onChoose={setCustomer} />
            )}
            {type === "write_off" && (
              <SelectField
                label="Reason"
                name="writeOffReason"
                required
                defaultValue={bill?.writeOffReason ?? ""}
              >
                <option value="">Choose a reason</option>
                {WRITE_OFF_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {WRITE_OFF_REASON_NAMES[reason]}
                  </option>
                ))}
              </SelectField>
            )}
            <div className="sm:col-span-2">
              <TextAreaField label="Notes" name="notes" defaultValue={bill?.notes ?? ""} />
            </div>
          </div>
          {fromCustomer ? (
            <fieldset className="min-w-0 space-y-3 border-t border-slate-100 pt-4">
              <legend className="float-left w-full font-semibold">Pending cylinders</legend>
              <div className="clear-left">
                {!customer ? (
                  <Note>Choose a customer to see what they have pending.</Note>
                ) : date < startDate ? (
                  <Note>
                    {date
                      ? "A write-off cannot be dated before the start date."
                      : "Choose the bill date."}
                  </Note>
                ) : (
                  <WrittenOffCylinders
                    key={customer.id}
                    customer={customer}
                    date={date}
                    askAgain={refusals}
                  />
                )}
              </div>
            </fieldset>
          ) : (
            <fieldset className="min-w-0 space-y-3 border-t border-slate-100 pt-4">
              <legend className="float-left w-full font-semibold">Lines</legend>
              {lines.some((line) => line.optional) && (
                <p className="clear-left text-sm text-slate-500">
                  Leave the quantity blank for a gas that is not on the bill.
                </p>
              )}
              <LineList
                lines={lines}
                onChange={setLines}
                gases={gases}
                defaultFillState={defaultFillState}
              >
                <button type="button" onClick={addEveryGas} className={buttonStyles.secondary}>
                  + One line per gas
                </button>
              </LineList>
              <Totals lines={lines} defaultFillState={defaultFillState} />
            </fieldset>
          )}
        </ActionForm>
      </section>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-slate-500">{children}</p>;
}

/** The cylinders on the lines so far, to check against the paper or a count. */
function Totals({ lines, defaultFillState }: { lines: FormLine[]; defaultFillState: FillState }) {
  // A quantity counts once it is one the bill could be saved with.
  const counted = lines.map((line) => {
    const quantity = Number(line.quantity);
    return {
      fillState: line.fillState ?? defaultFillState,
      quantity: Number.isInteger(quantity) && quantity > 0 ? quantity : 0,
    };
  });
  const sum = (of: typeof counted) => of.reduce((total, line) => total + line.quantity, 0);
  const totals = [
    ...FILL_STATES.map((fillState) => ({
      label: FILL_STATE_NAMES[fillState],
      count: sum(counted.filter((line) => line.fillState === fillState)),
      // Defective cylinders are seldom on a bill, so are counted only when some are.
      hiddenAtNone: fillState === "defective",
    })),
    { label: "Total", count: sum(counted), hiddenAtNone: false },
  ];

  return (
    <dl aria-live="polite" className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
      {totals
        .filter((total) => total.count > 0 || !total.hiddenAtNone)
        .map(({ label, count }) => (
          <div key={label} className="flex gap-2">
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-semibold">{count}</dd>
          </div>
        ))}
    </dl>
  );
}
