"use client";

import { checkInput, companyDetailsSchema, type Company } from "@gasflow/shared";
import { ActionDialog } from "@/components/action-dialog";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import type { Outcome } from "@/lib/api";
import { addCompany, deleteCompany, renameCompany } from "./actions";

export function AddCompanyForm() {
  async function submit(form: FormData): Promise<Outcome> {
    const { data, problem } = checkInput(companyDetailsSchema, { name: form.get("name") });
    return data ? addCompany(data) : { error: problem };
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold">Add a company</h2>
      <ActionForm action={submit} submitLabel="Add company">
        <div className="max-w-sm">
          <Field label="Name" name="name" required autoComplete="off" />
        </div>
      </ActionForm>
    </section>
  );
}

/** What an admin can do about one company. */
export function CompanyActions({
  company: { id, name },
  canDelete,
}: {
  company: Company;
  canDelete: boolean;
}) {
  async function rename(form: FormData): Promise<Outcome> {
    const { data, problem } = checkInput(companyDetailsSchema, { name: form.get("name") });
    return data ? renameCompany(id, data) : { error: problem };
  }

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ActionDialog
        trigger="Rename"
        title={`Rename ${name}`}
        description="The new name shows everywhere, including on its customers’ stock cards."
        submitLabel="Save name"
        action={rename}
      >
        <Field label="Name" name="name" required defaultValue={name} autoComplete="off" />
      </ActionDialog>
      <ActionDialog
        // Only the button goes, as the box may be open to say why it was refused.
        trigger={canDelete ? "Delete" : undefined}
        title={`Delete ${name}?`}
        description="Only a company with no parties can be deleted, so no records are lost. This cannot be undone."
        submitLabel="Delete company"
        danger
        action={() => deleteCompany(id)}
      />
    </div>
  );
}
