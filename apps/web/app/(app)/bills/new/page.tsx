import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeading } from "@/components/page-heading";
import { fetchCurrentCompany, fetchGases, fetchStartDate, fetchToday, orNull } from "@/lib/api";
import { OPENING_STOCK_PATH } from "@/lib/routes";
import { BillForm, type FormChoices } from "./bill-form";

export const metadata: Metadata = {
  title: "New bill · GasFlow",
};

export default async function NewBillPage() {
  await auth.protect();
  const [company, setup, today, gases] = await Promise.all([
    orNull(fetchCurrentCompany()),
    orNull(fetchStartDate()),
    orNull(fetchToday()),
    orNull(fetchGases()),
  ]);
  const choices: FormChoices | null =
    setup?.startDate && today && gases
      ? { startDate: setup.startDate, today, gases: gases.gases }
      : null;

  return (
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
        <BillForm companyId={company?.id ?? null} choices={choices} />
      )}
    </div>
  );
}
