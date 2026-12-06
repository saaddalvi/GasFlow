"use client";

import { checkInput, newBillSchema, type Bill, type Gas } from "@gasflow/shared";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ActionDialogHandle } from "@/components/action-dialog";
import { ActionForm } from "@/components/action-form";
import { BillDateField } from "@/components/bill-date-field";
import { buttonStyles } from "@/components/button-styles";
import { TextAreaField } from "@/components/fields";
import {
  asDispatchFormLines,
  asNewDispatchLines,
  blankDispatchLine,
  DispatchLineList,
  nextDispatchKey,
  totalDispatchLines,
  type DispatchFormLine,
} from "@/components/dispatch-line-fields";
import { LoadError } from "@/components/load-error";
import type { Outcome } from "@/lib/api";
import { holdEnter } from "@/lib/hold-enter";
import { billPath, BILLS_PATH } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";
import { correctBill } from "../actions";
import { saveBill } from "./actions";
import { ChallanNumberField, useEarlierBills, type RefusedRepeat } from "./bill-number-fields";
import { NewPartyDialog } from "./new-party-dialog";
import { PartyPicker, type ChosenParty } from "./party-picker";

/** What the form offers, and the dates it starts from. */
export interface FormChoices {
  startDate: string;
  today: string;
  gases: Gas[];
}

/** A dispatch bill, to be corrected on this form. */
export type FormBill = Bill & { type: "dispatch" };

/** The form for a dispatch bill, new or being corrected. */
export function BillForm({
  choices,
  bill,
}: {
  choices: FormChoices | null;
  /** The bill being corrected. Left out for a new one. */
  bill?: FormBill;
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
  bill?: FormBill;
}) {
  const router = useRouter();
  const [paperNumber, setPaperNumber] = useState(bill?.number ?? "");
  const [date, setDate] = useState(bill?.date ?? today);
  const [customer, setCustomer] = useState<ChosenParty | null>(() => (bill ? namedOn(bill) : null));
  const [newName, setNewName] = useState("");
  // A dispatch bill's lines have a filled and an empty quantity instead of a fill state.
  const [lines, setLines] = useState(() =>
    bill ? asDispatchFormLines(bill) : [blankDispatchLine(1)],
  );
  // How many saves have been turned down, each of which may mean the number is taken.
  const [refusals, setRefusals] = useState(0);
  // Staff have said the number is a repeat of an earlier bill's. It is for this number only.
  const [repeatConfirmed, setRepeatConfirmed] = useState(false);
  // The earlier bills the server named when it refused an unconfirmed repeat.
  const [refused, setRefused] = useState<RefusedRepeat>();
  const earlierBills = useEarlierBills(paperNumber, refusals, bill, refused);
  const newParty = useRef<ActionDialogHandle>(null);

  function changeNumber(number: string) {
    setPaperNumber(number);
    setRepeatConfirmed(false);
  }

  async function submit(form: FormData): Promise<Outcome> {
    // The check leaves out whatever is no part of a dispatch bill.
    const { data, problem } = checkInput(newBillSchema, {
      type: "dispatch",
      number: paperNumber,
      repeatConfirmed,
      date,
      customerId: customer?.id ?? "",
      notes: form.get("notes"),
      lines: asNewDispatchLines(lines),
    });
    let outcome: Outcome;
    if (!data) {
      outcome = { error: problem };
    } else if (earlierBills.length > 0 && !repeatConfirmed) {
      outcome = { error: "Confirm that the challan number is a repeat before saving." };
    } else {
      outcome = await (bill ? correctBill(bill.id, data) : saveBill(data));
      // Another bill may have taken the number meanwhile: show the confirmation now.
      if (outcome.earlierBills && data.type === "dispatch") {
        setRefused({ number: data.number, bills: outcome.earlierBills });
      }
    }
    if (outcome.error) setRefusals((count) => count + 1);
    return outcome;
  }

  /** Adds a line for each gas that has none, in place of any left wholly blank. */
  function addEveryGas() {
    const kept = lines.filter((line) => line.gasId || line.filled || line.empty);
    const listed = new Set(kept.map((line) => line.gasId));
    const first = nextDispatchKey(lines);
    const added: DispatchFormLine[] = gases
      // A retired gas is here only for a bill that already has it.
      .filter((gas) => gas.active && !listed.has(gas.id))
      .map((gas, index) => ({
        ...blankDispatchLine(first + index),
        gasId: gas.id,
        optional: true,
      }));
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
            <ChallanNumberField
              number={paperNumber}
              onNumber={changeNumber}
              earlierBills={earlierBills}
              confirmed={repeatConfirmed}
              onConfirmed={setRepeatConfirmed}
            />
            <BillDateField startDate={startDate} value={date} onChange={setDate} />
            <PartyPicker
              type="customer"
              chosen={customer}
              onChoose={setCustomer}
              onNew={(typed) => {
                setNewName(typed);
                newParty.current?.open();
              }}
            />
            <div className="sm:col-span-2">
              <TextAreaField label="Notes" name="notes" defaultValue={bill?.notes ?? ""} />
            </div>
          </div>
          <fieldset className="min-w-0 space-y-3 border-t border-slate-100 pt-4">
            <legend className="float-left w-full font-semibold">Lines</legend>
            {lines.some((line) => line.optional) && (
              <p className="clear-left text-sm text-slate-500">
                Leave both quantities blank for a gas that is not on the paper.
              </p>
            )}
            <DispatchLineList lines={lines} onChange={setLines} gases={gases}>
              <button type="button" onClick={addEveryGas} className={buttonStyles.secondary}>
                + One line per gas
              </button>
            </DispatchLineList>
            <DispatchTotals lines={lines} />
          </fieldset>
        </ActionForm>
      </section>
      {/* Outside the bill's form, since one form cannot sit inside another. */}
      <NewPartyDialog ref={newParty} type="customer" name={newName} onAdded={setCustomer} />
    </div>
  );
}

/** The customer a dispatch bill goes to. */
function namedOn({ to }: FormBill): ChosenParty | null {
  return to && to.type !== "shop" ? to : null;
}

/** What a dispatch bill's lines send and take back so far, to check against the paper. */
function DispatchTotals({ lines }: { lines: DispatchFormLine[] }) {
  const { filled, empty, total } = totalDispatchLines(lines);

  return (
    <dl aria-live="polite" className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
      {[
        ["Filled", filled],
        ["Empty returned", empty],
        ["Total", total],
      ].map(([label, count]) => (
        <div key={label} className="flex gap-2">
          <dt className="text-slate-500">{label}</dt>
          <dd className="font-semibold">{count}</dd>
        </div>
      ))}
    </dl>
  );
}
