import { auth } from "@clerk/nextjs/server";
import { unmatchedListQuerySchema } from "@gasflow/shared";
import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { fetchCurrentCompany, fetchUnmatched, orNull } from "@/lib/api";
import { UnmatchedRows } from "./unmatched-rows";

export const metadata: Metadata = {
  title: "Unmatched returns · GasFlow",
};

const pageSchema = unmatchedListQuerySchema.pick({ page: true });

export default async function UnmatchedReturnsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  // An address typed by hand that asks for nonsense gets the first page.
  // Every customer's of the company, whatever else it asks for.
  const asked = pageSchema.safeParse(await searchParams);
  const { page } = asked.data ?? pageSchema.parse({});
  const company = await orNull(fetchCurrentCompany());
  const list = company && (await orNull(fetchUnmatched({ companyId: company.id, page })));

  return (
    <div className="space-y-6">
      <PageHeading
        title="Unmatched returns"
        subtitle="Cylinders that came back beyond everything pending, and are not yet on a bill. The oldest first."
      />
      {/* Kept through a failed load, so that an open box is not lost. */}
      <UnmatchedRows list={list} />
    </div>
  );
}
