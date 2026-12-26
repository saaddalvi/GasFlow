"use client";

import type { Company } from "@gasflow/shared";
import { useChooseCompany, useKeepCompaniesCurrent } from "@/components/current-company";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { withCompany } from "@/lib/company-address";

/** In place of a page that needs a company, until one is chosen. Then the page follows. */
export function ChooseCompany({ companies, address }: { companies: Company[]; address: string }) {
  const { choose, pending, failed } = useChooseCompany();
  useKeepCompaniesCurrent(companies);

  return (
    <div className="max-w-xl space-y-6">
      <PageHeading
        title="Choose a company"
        subtitle="You will see its customers and bills. You can switch at the top of any page."
      />
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {companies.map((company) => (
          <li key={company.id}>
            <button
              type="button"
              disabled={pending}
              onClick={() => choose(company, withCompany(address, company.id))}
              className="w-full px-5 py-4 text-left font-medium text-brand-700 wrap-anywhere hover:bg-slate-50 disabled:opacity-60"
            >
              {company.name}
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <LoadError>The company could not be chosen. Check your connection and try again.</LoadError>
      )}
    </div>
  );
}
