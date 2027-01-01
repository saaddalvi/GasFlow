"use client";

import { checkInput, newBillSchema, type Bill, type Gas } from "@gasflow/shared";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ActionDialogHandle } from "@/components/action-dialog";
import { ActionForm } from "@/components/action-form";
import { BillDateField } from "@/components/bill-date-field";
import { buttonStyles } from "@/components/button-styles";
import { Field, TextAreaField } from "@/components/fields";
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
import { inCompany } from "@/lib/company-address";
import { holdEnter } from "@/lib/hold-enter";
import { billPath, BILLS_PATH } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";
import { correctBill } from "../actions";
import { saveBill } from "./actions";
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
  companyId,
  choices,
  bill,
}: {
  /** The company whose customers are offered, and which one added from the bill joins. */
  companyId: string | null;
  choices: FormChoices | null;
  /** The bill being corrected. Left out for a new one. */
  bill?: FormBill;
}) {
  const shown = useLastGiven(choices);
  const company = useLastGiven(companyId);

  return shown && company ? (
    <Form companyId={company} choices={shown} bill={bill} />
  ) : (
    <LoadError>
      The form could not be loaded. Check that the API is running, then reload the page.
    </LoadError>
  );
}

function Form({
  companyId,
  choices: { startDate, today, gases },
  bill,
}: {
  companyId: string;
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
  // As they were when the form opened, whatever the page has loaded since.
  const [notes] = useState(bill?.notes ?? "");
  // Sent with every try, so that one whose answer was lost is not saved twice.
  const [submissionId] = useState(() => crypto.randomUUID());
  // Of the bill as the form opened with it, whatever the page has loaded since.
  const [correctionsSeen] = useState(bill?.earlierVersions.length ?? 0);
  const newParty = useRef<ActionDialogHandle>(null);

  async function submit(form: FormData): Promise<Outcome> {
    // The check leaves out whatever is no part of a dispatch bill.
    const { data, problem } = checkInput(newBillSchema, {
      type: "dispatch",
      number: paperNumber,
      date,
      customerId: customer?.id ?? "",
      notes: form.get("notes"),
      lines: asNewDispatchLines(lines),
    });
    if (!data) return { error: problem };
    return bill ? correctBill(bill.id, data, correctionsSeen) : saveBill(data, submissionId);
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
    <div className="max-w-3xl xl:max-w-none">
      <section onKeyDown={holdEnter} className="rounded-xl border border-slate-200 bg-white p-5">
        <ActionForm
          action={submit}
          submitLabel={bill ? "Save correction" : "Save bill"}
          onCancel={() => router.push(bill ? billPath(bill.id) : inCompany(BILLS_PATH, companyId))}
        >
          <div className="grid gap-4">
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]">
              <Field
                label="Challan No"
                required
                autoComplete="off"
                value={paperNumber}
                onChange={(event) => setPaperNumber(event.target.value)}
              />
              <BillDateField startDate={startDate} today={today} value={date} onChange={setDate} />
              <div className="sm:col-span-2 lg:col-span-1">
                <PartyPicker
                  companyId={companyId}
                  type="customer"
                  chosen={customer}
                  onChoose={setCustomer}
                  onNew={(typed) => {
                    setNewName(typed);
                    newParty.current?.open();
                  }}
                />
              </div>
            </div>
            <TextAreaField label="Notes" name="notes" defaultValue={notes} />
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
          </div>
        </ActionForm>
      </section>
      {/* Outside the bill's form, since one form cannot sit inside another. */}
      <NewPartyDialog
        ref={newParty}
        companyId={companyId}
        type="customer"
        name={newName}
        onAdded={setCustomer}
      />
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
