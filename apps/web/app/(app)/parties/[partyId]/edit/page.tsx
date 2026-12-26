import { billListQuerySchema, PARTY_TYPE_NAMES, type Company, type Party } from "@gasflow/shared";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { PageHeading } from "@/components/page-heading";
import { fetchBills, fetchCompanies, orNull } from "@/lib/api";
import { loadParty } from "../load-party";
import { PartyForm } from "../../party-form";

export const metadata: Metadata = {
  title: "Edit party · GasFlow",
};

export default async function EditPartyPage({ params }: { params: Promise<{ partyId: string }> }) {
  await auth.protect();
  const loaded = await loadParty(params);
  if (!loaded.party) {
    return loaded.failure;
  }
  const { party } = loaded;
  const { companies, billed } = await loadMove(party);

  return (
    <InCompany company={party.company} companies={companies} record={party.id}>
      <div className="space-y-8">
        <PageHeading title={`Edit ${party.name}`} subtitle={PARTY_TYPE_NAMES[party.type]} />
        <PartyForm party={party} move={{ companies: companies ?? null, billed }} />
      </div>
    </InCompany>
  );
}

/** Every company, if they could be loaded, and whether any bill keeps the party in its own. */
async function loadMove({ id: partyId, company }: Party): Promise<{
  companies?: Company[];
  /** Null if that is not known. */
  billed: boolean | null;
}> {
  // Of either status, as a cancelled bill keeps a party where it is too.
  const ofParty = billListQuerySchema.parse({ companyId: company.id, partyId });
  const [companies, bills] = await Promise.all([
    orNull(fetchCompanies()),
    orNull(fetchBills(ofParty)),
  ]);
  return {
    companies: companies?.map(({ id, name }) => ({ id, name })),
    billed: bills && bills.total > 0,
  };
}
