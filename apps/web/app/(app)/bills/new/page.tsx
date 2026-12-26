import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompany } from "../../load-company";
import { Link } from "@/components/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { fetchGases, fetchStartDate, fetchToday, orNull } from "@/lib/api";
import { NEW_BILL_PATH, OPENING_STOCK_PATH } from "@/lib/routes";
import { BillForm, type FormChoices } from "./bill-form";

export const metadata: Metadata = {
  title: "New bill · GasFlow",
};

export default async function NewBillPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  const [inCompany, setup, today, gases] = await Promise.all([
    loadCompany(NEW_BILL_PATH, searchParams),
    orNull(fetchStartDate()),
    orNull(fetchToday()),
    orNull(fetchGases()),
  ]);
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;
  const choices: FormChoices | null =
    setup?.startDate && today && gases
      ? { startDate: setup.startDate, today, gases: gases.gases }
      : null;

  return (
    <InCompany {...inCompany}>
      <div className="space-y-6">
        <PageHeading
          title="New bill"
          subtitle="Cylinders going out from the shop, copied from the paper."
        />
        {setup && !setup.startDate ? (
          <EmptyState>
            An admin has to set the start date, on the{" "}
            <Link href={OPENING_STOCK_PATH} className="text-brand-700 underline">
              Opening stock
            </Link>{" "}
            page, before bills are entered.
          </EmptyState>
        ) : (
          <BillForm key={companyId} companyId={companyId} choices={choices} />
        )}
      </div>
    </InCompany>
  );
}
