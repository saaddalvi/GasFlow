"use client";

import { checkInput, newPartySchema, partyChangesSchema, type Party } from "@gasflow/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckboxField, Field, TextAreaField } from "@/components/fields";
import { LoadError } from "@/components/load-error";
import type { Outcome } from "@/lib/api";
import { changedOnly } from "@/lib/changed-only";
import { addParty, saveParty } from "./actions";
import { PARTIES_PATH, partyPath } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";

/** Adds a party to the company given, or says that the page could not load it. */
export function NewPartyForm({ companyId }: { companyId: string | null }) {
  const company = useLastGiven(companyId);

  return company ? (
    <PartyForm companyId={company} />
  ) : (
    <LoadError>
      The form could not be loaded. Check that the API is running, then reload the page.
    </LoadError>
  );
}

/** Adds a party to a company, or changes the one given. */
export function PartyForm({
  party,
  companyId,
}: { party: Party; companyId?: undefined } | { party?: undefined; companyId: string }) {
  const router = useRouter();
  // The party as it was when the form opened, whatever the page has loaded since.
  const [opened] = useState(party);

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
      const { data, problem } = checkInput(partyChangesSchema, typed);
      return data ? saveParty(opened.id, changedOnly(data, opened)) : { error: problem };
    }
    const { data, problem } = checkInput(newPartySchema, { ...typed, companyId });
    return data ? addParty(data) : { error: problem };
  }

  return (
    <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
      <ActionForm
        action={submit}
        submitLabel={opened ? "Save changes" : "Create party"}
        onCancel={() => router.push(opened ? partyPath(opened.id) : PARTIES_PATH)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" name="name" required defaultValue={opened?.name} autoComplete="off" />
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
