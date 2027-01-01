"use client";

import { returnCustomerListSchema, type ReturnCustomerList } from "@gasflow/shared";
import { SearchPicker, type Choice } from "@/components/search-picker";
import { listedDetail, partyDetail, type PartyDetails } from "@/lib/party-detail";
import { RETURN_LOOKUP_PATH } from "@/lib/routes";

type Customer = ReturnCustomerList["customers"][number];

/**
 * A box to search a company's active customers by name and choose one, each shown with
 * what they have pending. A customer's write-off uses it.
 */
export function CustomerPicker({
  companyId,
  chosen,
  onChoose,
  focused = false,
}: {
  /** The company of the page, whose customers are offered. */
  companyId: string;
  chosen: (Choice & PartyDetails) | null;
  onChoose: (customer: (Choice & PartyDetails) | null) => void;
  /** Whether the box takes the focus, so that typing can start at once. */
  focused?: boolean;
}) {
  return (
    <SearchPicker
      label="Customer"
      noun="customer"
      focused={focused}
      chosen={chosen}
      onChoose={(customer: Customer | null) => onChoose(customer)}
      address={(search) =>
        `${RETURN_LOOKUP_PATH}/customers?${new URLSearchParams({ companyId, search }).toString()}`
      }
      schema={returnCustomerListSchema}
      read={({ customers, total }) => ({ options: customers, total })}
      detail={(customer, listed) => {
        const detail = listedDetail(customer, listed);
        return (
          <>
            <span className="tabular-nums">{customer.pending} pending</span>
            {detail && ` · ${detail}`}
          </>
        );
      }}
      chosenNote={chosen && partyDetail(chosen)}
    />
  );
}
