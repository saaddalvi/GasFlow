"use client";

import { returnCustomerListSchema, type ReturnCustomerList } from "@gasflow/shared";
import { SearchPicker, type Choice } from "@/components/search-picker";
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
  chosen: Choice | null;
  onChoose: (customer: Choice | null) => void;
  /** Whether the box takes the focus, so that typing can start at once. */
  focused?: boolean;
}) {
  return (
    <SearchPicker
      label="Customer"
      noun="customer"
      focused={focused}
      chosen={chosen}
      onChoose={(customer: Customer | null) =>
        onChoose(customer && { id: customer.id, name: customer.name })
      }
      address={(search) =>
        `${RETURN_LOOKUP_PATH}/customers?${new URLSearchParams({ companyId, search }).toString()}`
      }
      schema={returnCustomerListSchema}
      read={({ customers, total }) => ({ options: customers, total })}
      detail={({ pending, mobile }) => (
        <>
          <span className="tabular-nums">{pending} pending</span>
          {mobile && ` · ${mobile}`}
        </>
      )}
    />
  );
}
