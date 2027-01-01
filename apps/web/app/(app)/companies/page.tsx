import { auth } from "@clerk/nextjs/server";
import type { ListedCompany } from "@gasflow/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InCompany } from "@/components/current-company";
import { ListSection } from "@/components/list-section";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { fetchCompanies, fetchMe, orNull } from "@/lib/api";
import { AddCompanyForm, CompanyActions } from "./company-forms";

export const metadata: Metadata = {
  title: "Companies · GasFlow",
};

export default async function CompaniesPage() {
  await auth.protect();
  const [me, listed] = await Promise.all([orNull(fetchMe()), orNull(fetchCompanies())]);
  // Only admins have this screen. The API refuses everyone else whatever is shown here.
  if (me && !me.isAdmin) {
    notFound();
  }
  const companies = me && listed;

  return (
    <div className="space-y-8">
      <PageHeading
        title="Companies"
        subtitle="Each has its own customers and their bills. All share the shop."
      />
      {/* Of no one company, but the top bar should list the same ones. */}
      <InCompany
        company={null}
        companies={companies?.map(({ id, name }) => ({ id, name })) ?? undefined}
      >
        {/* Kept through a failed load, so that what was typed is not lost. */}
        <AddCompanyForm />
        {companies ? (
          <Companies companies={companies} />
        ) : (
          <LoadError>
            The companies could not be loaded. Check that the API is running, then reload the page.
          </LoadError>
        )}
      </InCompany>
    </div>
  );
}

function Companies({ companies }: { companies: ListedCompany[] }) {
  return (
    <ListSection title="Companies">
      {companies.map(({ id, name, parties }) => (
        <li key={id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="min-w-0 text-sm">
            <p className="font-medium wrap-anywhere">{name}</p>
            <p className="text-slate-500">{countOfParties(parties)}</p>
          </div>
          <CompanyActions
            company={{ id, name }}
            canDelete={parties === 0 && companies.length > 1}
          />
        </li>
      ))}
    </ListSection>
  );
}

function countOfParties(count: number): string {
  if (count === 0) return "No parties";
  return count === 1 ? "1 party" : `${count} parties`;
}
