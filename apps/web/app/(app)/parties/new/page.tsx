import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompany } from "../../load-company";
import { PageHeading } from "@/components/page-heading";
import { NEW_PARTY_PATH } from "@/lib/routes";
import { PartyForm } from "../party-form";

export const metadata: Metadata = {
  title: "Add party · GasFlow",
};

export default async function NewPartyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  const inCompany = await loadCompany(NEW_PARTY_PATH, searchParams);
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;

  return (
    <InCompany {...inCompany}>
      <div className="space-y-8">
        <PageHeading title="Add party" subtitle="A customer." />
        <PartyForm key={companyId} companyId={companyId} />
      </div>
    </InCompany>
  );
}
