import { auth } from "@clerk/nextjs/server";
import { unmatchedListQuerySchema } from "@gasflow/shared";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompanyWith } from "../../load-company";
import { PageHeading } from "@/components/page-heading";
import { fetchUnmatched } from "@/lib/api";
import { UNMATCHED_RETURNS_PATH } from "@/lib/routes";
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
  const [inCompany, list] = await loadCompanyWith(
    UNMATCHED_RETURNS_PATH,
    searchParams,
    (companyId) => fetchUnmatched({ companyId, page }),
  );
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;

  return (
    <InCompany {...inCompany}>
      <div className="space-y-6">
        <PageHeading
          title="Unmatched returns"
          subtitle="Cylinders that came back beyond everything pending, and are not yet on a bill. The oldest first."
        />
        {/* Kept through a failed load, so that an open box is not lost. */}
        <UnmatchedRows key={companyId} list={list} />
      </div>
    </InCompany>
  );
}
