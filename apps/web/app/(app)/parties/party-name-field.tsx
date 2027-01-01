"use client";

import { partyListSchema, type Party } from "@gasflow/shared";
import { useState } from "react";
import { buttonStyles } from "@/components/button-styles";
import { Field } from "@/components/fields";
import { Link } from "@/components/link";
import { partyDetail } from "@/lib/party-detail";
import { partyPath, PARTIES_PATH } from "@/lib/routes";
import { useLookup } from "@/lib/use-lookup";

/** The field of a form that says another customer of the same name is meant. */
const ANOTHER = "sameName";

/**
 * A customer's name, which says who in the company has it already. Two may share one,
 * but only once staff have said that this is another. Its form is to ask
 * `whySameName` before saving, in case it is sent before the answer is in.
 */
export function PartyNameField({
  companyId,
  defaultValue = "",
  own,
  onUse,
}: {
  /** The company the customer is, or will be, in. Others may use the name freely. */
  companyId: string;
  defaultValue?: string;
  /** The customer being edited, whose name as it stands is not asked about. */
  own?: Pick<Party, "id" | "name">;
  /** Given where an existing customer can be taken instead of adding one. */
  onUse?: (party: Party) => void;
}) {
  const [name, setName] = useState(defaultValue);
  const asked = nameToAsk(name, own);
  const answer = useLookup(asked && addressFor(asked, companyId), partyListSchema);
  const others = answer?.data?.parties.filter((party) => party.id !== own?.id) ?? [];

  return (
    <div>
      <Field
        label="Name"
        name="name"
        required
        autoComplete="off"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <div aria-live="polite">
        {others.length > 0 && (
          <div className="mt-2 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
            <p className="font-medium text-amber-800">
              {others.length === 1
                ? "A customer already has this name."
                : `${others.length} customers already have this name.`}
            </p>
            <ul className="max-h-48 space-y-2 overflow-y-auto">
              {others.map((party) => (
                <li key={party.id} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block font-medium">
                      {party.name}
                      {!party.active && " (inactive)"}
                    </span>
                    <span className="line-clamp-2 text-slate-600">
                      {partyDetail(party) || "No mobile, contact person or address"}
                    </span>
                  </span>
                  {onUse && party.active ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        onUse(party);
                        event.currentTarget.closest("dialog")?.close();
                      }}
                      className={`${buttonStyles.secondary} shrink-0`}
                    >
                      Use<span className="sr-only"> {party.name}</span>
                    </button>
                  ) : (
                    // In a new tab, so that what has been typed here stays.
                    <Link
                      href={partyPath(party.id)}
                      target="_blank"
                      className="shrink-0 py-1 text-brand-700 underline"
                    >
                      Open<span className="sr-only"> {party.name} in a new tab</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            {/* Starts unticked for each name, and each company. */}
            <label
              key={`${companyId} ${asked}`}
              className="flex items-center gap-2 py-1 font-medium text-slate-700"
            >
              <input type="checkbox" name={ANOTHER} required className="size-4 accent-brand-500" />
              This is a different customer
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Why a customer should not be saved under a name yet: others have it, and the
 * form has not said that this is another one. Null if it can be.
 */
export async function whySameName(
  name: string,
  companyId: string,
  form: FormData,
  own?: Pick<Party, "id" | "name">,
): Promise<string | null> {
  const asked = nameToAsk(name, own);
  if (!asked || form.has(ANOTHER)) return null;
  try {
    const response = await fetch(addressFor(asked, companyId));
    if (!response.ok) throw new Error(`The web app answered ${response.status}.`);
    const { parties } = partyListSchema.parse(await response.json());
    return parties.some((party) => party.id !== own?.id)
      ? "A customer already has this name. Tick “This is a different customer” to save another."
      : null;
  } catch (error) {
    console.error(error);
    return "Could not check whether a customer already has this name. Try again.";
  }
}

/** The name to ask about, or null if there is nothing to ask. */
function nameToAsk(name: string, own?: Pick<Party, "name">): string | null {
  const asked = name.trim().replace(/\s+/g, " ");
  return asked && asked.toLowerCase() !== own?.name.toLowerCase() ? asked : null;
}

function addressFor(named: string, companyId: string): string {
  return `${PARTIES_PATH}/named?${new URLSearchParams({ companyId, named }).toString()}`;
}
