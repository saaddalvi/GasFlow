"use client";

import { checkInput, newPartySchema, type Party, type PartyType } from "@gasflow/shared";
import { ActionDialog, type ActionDialogHandle } from "@/components/action-dialog";
import { Field, TextAreaField } from "@/components/fields";
import type { Outcome } from "@/lib/api";
import { PartyNameField, whySameName } from "../../parties/party-name-field";
import { addParty } from "./actions";

/** Adds a party from a bill, leaving what has been entered on the bill as it is. */
export function NewPartyDialog({
  ref,
  companyId,
  type,
  name,
  onAdded,
}: {
  ref: React.Ref<ActionDialogHandle>;
  /** The company the party joins. */
  companyId: string;
  type: PartyType;
  /** What was typed in the picker, to begin the name with. */
  name: string;
  /** Called with the party added, or the existing one taken instead. */
  onAdded: (party: Party) => void;
}) {
  async function submit(form: FormData): Promise<Outcome> {
    const { data, problem } = checkInput(newPartySchema, {
      companyId,
      type,
      name: form.get("name"),
      mobile: form.get("mobile"),
      contactPerson: form.get("contactPerson"),
      address: form.get("address"),
    });
    if (!data) {
      return { error: problem };
    }
    const sameName = await whySameName(data.name, companyId, form);
    if (sameName) {
      return { error: sameName };
    }
    const { added, ...outcome } = await addParty(data);
    if (added) onAdded(added);
    return outcome;
  }

  return (
    <ActionDialog
      ref={ref}
      title={`New ${type}`}
      description={`The bill stays as it is. More details can be added on the ${type}'s page later.`}
      action={submit}
      submitLabel={`Add ${type}`}
    >
      <PartyNameField companyId={companyId} defaultValue={name} onUse={onAdded} />
      <Field label="Mobile" name="mobile" type="tel" autoComplete="off" />
      <Field label="Contact person" name="contactPerson" autoComplete="off" />
      <TextAreaField label="Address" name="address" />
    </ActionDialog>
  );
}
