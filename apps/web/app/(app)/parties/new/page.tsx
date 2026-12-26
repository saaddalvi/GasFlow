import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { fetchCurrentCompany, orNull } from "@/lib/api";
import { NewPartyForm } from "../party-form";

export const metadata: Metadata = {
  title: "Add party · GasFlow",
};

export default async function NewPartyPage() {
  await auth.protect();
  const company = await orNull(fetchCurrentCompany());

  return (
    <div className="space-y-8">
      <PageHeading title="Add party" subtitle="A customer." />
      <NewPartyForm companyId={company?.id ?? null} />
    </div>
  );
}
