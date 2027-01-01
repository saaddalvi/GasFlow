"use client";

import { partyListSchema, type Party } from "@gasflow/shared";
import { SearchForm } from "@/components/search-form";
import { useState } from "react";
import { buttonStyles } from "@/components/button-styles";
import { Field } from "@/components/fields";
import { SearchPicker, type Choice } from "@/components/search-picker";
import { listedDetail } from "@/lib/party-detail";
import { STOCK_CARD_PATH } from "@/lib/routes";

/**
 * Chooses whose card to show and over which dates. What is chosen goes into the
 * address. Give it a new key when the address changes, so that it starts afresh.
 */
export function CardFilters({
  companyId,
  party,
  from,
  to,
}: {
  /** The company of the page, whose customers are offered. */
  companyId: string;
  party: Choice | null;
  from?: string;
  to?: string;
}) {
  const [chosen, setChosen] = useState(party);

  return (
    <SearchForm
      action={STOCK_CARD_PATH}
      className="rounded-xl border border-slate-200 bg-white p-5 print:hidden"
    >
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <SearchPicker
          label="Customer"
          noun="party"
          plural="parties"
          noMatch="No customer matches."
          chosen={chosen}
          onChoose={(found: Party | null) => setChosen(found && { id: found.id, name: found.name })}
          address={(search) =>
            `${STOCK_CARD_PATH}/parties?${new URLSearchParams({ companyId, search }).toString()}`
          }
          schema={partyListSchema}
          read={({ parties, total }) => ({ options: parties, total })}
          detail={(found, listed) =>
            [!found.active && "Inactive", listedDetail(found, listed)].filter(Boolean).join(" · ")
          }
        />
        {chosen && <input type="hidden" name="partyId" value={chosen.id} />}
        <Field
          label="From"
          name="from"
          type="date"
          defaultValue={from}
          hint="Blank begins on 1 April."
        />
        <Field label="To" name="to" type="date" defaultValue={to} />
        {/* Level with the boxes, below their labels. */}
        <button
          type="submit"
          disabled={!chosen}
          className={`${buttonStyles.secondary} justify-self-start lg:mt-6`}
        >
          Apply
        </button>
      </div>
    </SearchForm>
  );
}
