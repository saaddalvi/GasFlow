import { auth } from "@clerk/nextjs/server";
import { stockReportQuerySchema, type StockReport, type StockReportRow } from "@gasflow/shared";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompanyWith } from "../../load-company";
import { Link } from "@/components/link";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { NoRecords, ReportDayPicker, reportDayHref } from "@/components/report-day";
import { CountCell, ReportTable, ROW_HEADING_CELL } from "@/components/report-table";
import { fetchShopIsShared, fetchStockReport, fetchToday, orNull } from "@/lib/api";
import { formatDate, monthEnds } from "@/lib/dates";
import { STOCK_REPORT_PATH } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Stock · GasFlow",
};

const daySchema = stockReportQuerySchema.omit({ companyId: true });

const MONTH_END_SHORTCUTS = 6;

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  // An address typed by hand that asks for nonsense gets today.
  const asked = daySchema.safeParse(await searchParams);
  const [[inCompany, report], shopIsShared, today] = await Promise.all([
    loadCompanyWith(STOCK_REPORT_PATH, searchParams, (companyId) =>
      fetchStockReport({ ...asked.data, companyId }),
    ),
    orNull(fetchShopIsShared()),
    orNull(fetchToday()),
  ]);
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;

  return (
    <InCompany {...inCompany}>
      <div className="space-y-6">
        <PageHeading
          title="Stock"
          subtitle={[
            report
              ? `Where the cylinders were at the end of ${formatDate(report.date)}.`
              : "Where the cylinders are.",
            shopIsShared && "Every company shares the one shop.",
          ]
            .filter(Boolean)
            .join(" ")}
        />
        {report && today && shopIsShared !== null ? (
          <>
            <DatePicker key={companyId} report={report} today={today} />
            <Figures report={report} shopIsShared={shopIsShared} />
          </>
        ) : (
          <LoadError>
            The stock report could not be loaded. Check that the API is running, then reload the
            page.
          </LoadError>
        )}
      </div>
    </InCompany>
  );
}

/** Chooses the day: by date, one day at a time, or by shortcut. */
function DatePicker({
  report: { date, startDate },
  today,
}: {
  report: StockReport;
  today: string;
}) {
  const shortcuts = [
    { label: "Today", to: today },
    ...(startDate ? monthEnds(startDate, today, MONTH_END_SHORTCUTS) : []).map((end) => ({
      label: formatDate(end),
      to: end,
    })),
  ];

  return (
    <ReportDayPicker path={STOCK_REPORT_PATH} date={date}>
      <nav aria-label="Shortcuts" className="flex flex-wrap gap-2">
        {shortcuts.map(({ label, to }) => (
          <Link
            key={label}
            href={reportDayHref(STOCK_REPORT_PATH, to)}
            aria-current={to === date ? "date" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              to === date
                ? "border-brand-200 bg-brand-50 font-medium text-brand-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </ReportDayPicker>
  );
}

/** The counts gas by gas, with other companies' customers only when there are others. */
function Figures({
  report: { startDate, rows },
  shopIsShared,
}: {
  report: StockReport;
  shopIsShared: boolean;
}) {
  const headings = shopIsShared
    ? [
        "Gas",
        "At the shop",
        "With this company’s customers",
        "With other companies’ customers",
        "Total",
      ]
    : ["Gas", "At the shop", "With customers", "Total"];
  if (rows.length === 0) {
    return <NoRecords startDate={startDate} />;
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500 sm:hidden">
        Scroll the table sideways to see every column.
      </p>
      <ReportTable>
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            {headings.map((heading, index) => (
              <th
                key={heading}
                scope="col"
                className={`${index === 0 ? ROW_HEADING_CELL : "border-l border-slate-100 px-3 py-3"} align-bottom font-semibold`}
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <Row key={row.gas.id} row={row} shopIsShared={shopIsShared} />
          ))}
        </tbody>
      </ReportTable>
    </div>
  );
}

function Row({
  row: { gas, shop, customers, otherCompanies, total },
  shopIsShared,
}: {
  row: StockReportRow;
  shopIsShared: boolean;
}) {
  return (
    <tr>
      <th scope="row" className={`${ROW_HEADING_CELL} font-medium`}>
        {gas.name}
      </th>
      <CountCell count={shop} startsGroup />
      <CountCell count={customers} startsGroup />
      {shopIsShared && <CountCell count={otherCompanies} startsGroup />}
      <CountCell count={total} startsGroup bold />
    </tr>
  );
}
