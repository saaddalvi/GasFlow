import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import {
  fetchCurrentCompany,
  fetchGases,
  fetchMe,
  fetchStartDate,
  fetchToday,
  orNull,
} from "@/lib/api";
import { OPENING_STOCK_PATH } from "@/lib/routes";
import type { FormChoices } from "../new/bill-form";
import { CylindersForm } from "./cylinders-form";

export const metadata: Metadata = {
  title: "Add or write off cylinders · GasFlow",
};

export default async function AddOrWriteOffPage() {
  await auth.protect();
  const [company, me, setup, today, gases] = await Promise.all([
    orNull(fetchCurrentCompany()),
    orNull(fetchMe()),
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
        title="Add or write off cylinders"
        subtitle="Cylinders joining the business, or leaving it from the shop or a customer."
      />
      {!me ? (
        <LoadError>
          The page could not be loaded. Check that the API is running, then reload the page.
        </LoadError>
      ) : !me.isAdmin ? (
        // The API refuses everyone else whatever is shown here.
        <EmptyState>Only an admin can add or write off cylinders.</EmptyState>
      ) : setup && !setup.startDate ? (
        <EmptyState>
          An admin has to set the start date, on the{" "}
          <Link href={OPENING_STOCK_PATH} className="text-brand-700 underline">
            Opening stock
          </Link>{" "}
          page, before bills are entered.
        </EmptyState>
      ) : (
        <CylindersForm companyId={company?.id ?? null} choices={choices} />
      )}
    </div>
  );
}
