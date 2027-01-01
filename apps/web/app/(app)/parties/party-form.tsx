"use client";

import {
  checkInput,
  newPartySchema,
  partyChangesSchema,
  type Company,
  type Party,
} from "@gasflow/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckboxField, Field, SelectField, TextAreaField } from "@/components/fields";
import type { Outcome } from "@/lib/api";
import { inCompany } from "@/lib/company-address";
import { changedOnly } from "@/lib/changed-only";
import { addParty, saveParty } from "./actions";
import { PartyNameField, whySameName } from "./party-name-field";
import { PARTIES_PATH, partyPath } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";

/** What decides whether a party can be moved to another company. */
interface Move {
  /** Every company, by name. Null when they could not be loaded. */
  companies: Company[] | null;
  /** Whether any bill names the party, which then has to stay. Null if that is not known. */
  billed: boolean | null;
}

/** Adds a party to a company, or changes the one given. */
export function PartyForm({
  party,
  move,
  companyId,
}:
  | {
      party: Party;
      move?: Move;
      companyId?: undefined;
    }
  | { party?: undefined; move?: undefined; companyId: string }) {
  const router = useRouter();
  // The party as it was when the form opened, whatever the page has loaded since.
  const [opened] = useState(party);
  // Kept through a failed load, so that a company already chosen is not dropped unsaid.
  const companies = useLastGiven(move?.companies ?? null);
  const [chosen, setChosen] = useState<string>();
  // Only while the party can be moved there, as either can change with the form open.
  const moveTo = move?.billed === false && companies?.find(({ id }) => id === chosen)?.id;
  // The company the party will be in once saved, where its name may be taken already.
  const company = moveTo || (party ? party.company.id : companyId);
  const own = opened?.company.id === company ? opened : undefined;

  async function submit(form: FormData): Promise<Outcome> {
    const typed = {
      name: form.get("name"),
      abbreviation: form.get("abbreviation"),
      mobile: form.get("mobile"),
      contactPerson: form.get("contactPerson"),
      address: form.get("address"),
      notes: form.get("notes"),
      active: form.has("active"),
    };
    if (opened) {
      // Only a party that can be moved has the field.
      const moved = form.has("companyId") ? { companyId: form.get("companyId") } : {};
      const { data, problem } = checkInput(partyChangesSchema, { ...typed, ...moved });
      if (!data) return { error: problem };
      const sameName = data.name ? await whySameName(data.name, company, form, own) : null;
      const before = { ...opened, companyId: opened.company.id };
      return sameName ? { error: sameName } : saveParty(opened.id, changedOnly(data, before));
    }
    const { data, problem } = checkInput(newPartySchema, { ...typed, companyId });
    if (!data) return { error: problem };
    const sameName = await whySameName(data.name, company, form);
    return sameName ? { error: sameName } : addParty(data);
  }

  return (
    <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
      <ActionForm
        action={submit}
        submitLabel={opened ? "Save changes" : "Create party"}
        onCancel={() =>
          router.push(opened ? partyPath(opened.id) : inCompany(PARTIES_PATH, companyId))
        }
      >
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <PartyNameField companyId={company} defaultValue={opened?.name} own={own} />
          <Field
            label="Abbreviation"
            name="abbreviation"
            defaultValue={opened?.abbreviation}
            autoComplete="off"
            hint="Leave blank to make one from the name."
          />
          <Field
            label="Mobile"
            name="mobile"
            type="tel"
            defaultValue={opened?.mobile ?? ""}
            autoComplete="off"
          />
          <Field
            label="Contact person"
            name="contactPerson"
            defaultValue={opened?.contactPerson ?? ""}
            autoComplete="off"
          />
          <div className="sm:col-span-2">
            <TextAreaField label="Address" name="address" defaultValue={opened?.address ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <TextAreaField label="Notes" name="notes" defaultValue={opened?.notes ?? ""} />
          </div>
          {move && companies && companies.length > 1 && (
            <div className="sm:col-span-2">
              <CompanyField
                companies={companies}
                billed={move.billed}
                current={party.company}
                chosen={company}
                onChoose={setChosen}
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <CheckboxField
              label="Active"
              name="active"
              defaultChecked={opened?.active ?? true}
              hint="Inactive parties are not offered on anything new. A party that holds cylinders or has unmatched returns has to stay active."
            />
          </div>
        </div>
      </ActionForm>
    </section>
  );
}

/** The company of a party being changed, to choose another or to say why it has to stay. */
function CompanyField({
  companies,
  billed,
  current,
  chosen,
  onChoose,
}: {
  companies: Company[];
  billed: Move["billed"];
  current: Company;
  /** The id of the company it is to be in. */
  chosen: string;
  onChoose: (companyId: string) => void;
}) {
  if (billed !== false) {
    return (
      <div className="text-sm">
        <p className="font-medium text-slate-700">Company</p>
        <p className="mt-1 wrap-anywhere">{current.name}</p>
        <p className="mt-1 text-xs text-slate-500">
          {billed
            ? "This party can’t be moved to another company, because a bill names it. Cancelled bills count too."
            : "Whether this party can be moved to another company could not be checked. Reload the page to try again."}
        </p>
      </div>
    );
  }
  return (
    <SelectField
      label="Company"
      name="companyId"
      value={chosen}
      onChange={(event) => onChoose(event.target.value)}
      hint="You can move the party until a bill names it."
    >
      {companies.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}
