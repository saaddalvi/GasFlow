import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompany } from "./load-company";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { NoRecords } from "@/components/report-day";
import { fetchDashboard, fetchMe, fetchShopIsShared, orNull } from "@/lib/api";
import { formatDateInFull } from "@/lib/dates";
import { DASHBOARD_PATH } from "@/lib/routes";
import { Cylinders } from "./dashboard/cylinders";
import { QuickActions } from "./dashboard/quick-actions";
import { Today } from "./dashboard/today";

export const metadata: Metadata = {
  title: "Dashboard · GasFlow",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  const [inCompany, shopIsShared, me] = await Promise.all([
    loadCompany(DASHBOARD_PATH, searchParams),
    orNull(fetchShopIsShared()),
    orNull(fetchMe()),
  ]);
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;
  const dashboard = await orNull(fetchDashboard({ companyId }));

  return (
    <InCompany {...inCompany}>
      <div className="space-y-8">
        <PageHeading
          title={me ? `Welcome, ${me.displayName}` : "Welcome"}
          subtitle={
            dashboard
              ? `Here's where things stand today, ${formatDateInFull(dashboard.date)}.`
              : "Here's where things stand today."
          }
        />
        {!dashboard || shopIsShared === null ? (
          <LoadError>
            Today&apos;s figures could not be loaded. Check that the API is running, then reload the
            page.
          </LoadError>
        ) : !dashboard.startDate ? (
          <NoRecords startDate={null} />
        ) : (
          <>
            <Today dashboard={dashboard} startDate={dashboard.startDate} />
            <Cylinders dashboard={dashboard} shopIsShared={shopIsShared} />
          </>
        )}
        {/* Only admins enter opening stock. */}
        <QuickActions isAdmin={me?.isAdmin ?? false} />
      </div>
    </InCompany>
  );
}
