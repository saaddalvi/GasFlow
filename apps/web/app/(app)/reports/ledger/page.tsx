import { auth } from "@clerk/nextjs/server";
import { dayLedgerQuerySchema, type DayLedger } from "@gasflow/shared";
import type { Metadata } from "next";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { NoRecords, ReportDayPicker } from "@/components/report-day";
import { CountCell, ReportTable, ROW_HEADING_CELL } from "@/components/report-table";
import { fetchDayLedger, fetchShopIsShared, orNull } from "@/lib/api";
import { formatDateInFull } from "@/lib/dates";
import { DAY_LEDGER_PATH } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Day ledger · GasFlow",
};

const ROWS = [
  { count: "opening", label: "Opening" },
  { count: "in", label: "In" },
  { count: "out", label: "Out" },
  { count: "closing", label: "Closing" },
] as const;

export default async function DayLedgerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  // An address typed by hand that asks for nonsense gets today.
  const asked = dayLedgerQuerySchema.safeParse(await searchParams);
  const [ledger, shopIsShared] = await Promise.all([
    orNull(fetchDayLedger(asked.data ?? {})),
    orNull(fetchShopIsShared()),
  ]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Day ledger"
        subtitle={[
          ledger
            ? `The shop's cylinders on ${formatDateInFull(ledger.date)}.`
            : "The shop's cylinders over a day.",
          shopIsShared && "Every company shares the one shop, so this covers them all.",
        ]
          .filter(Boolean)
          .join(" ")}
      />
      {ledger ? (
        <>
          <ReportDayPicker path={DAY_LEDGER_PATH} date={ledger.date} />
          <Table ledger={ledger} />
        </>
      ) : (
        <LoadError>
          The day ledger could not be loaded. Check that the API is running, then reload the page.
        </LoadError>
      )}
    </div>
  );
}

function Table({ ledger: { startDate, gases, total } }: { ledger: DayLedger }) {
  if (gases.length === 0) {
    return <NoRecords startDate={startDate} />;
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500 lg:hidden">
        Scroll the table sideways to see every column.
      </p>
      <ReportTable>
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <td className={ROW_HEADING_CELL} />
            {gases.map(({ gas }) => (
              <th key={gas.id} scope="col" className="px-3 py-3 align-bottom font-semibold">
                {gas.name}
              </th>
            ))}
            <th
              scope="col"
              className="border-l border-slate-100 px-3 py-3 align-bottom font-semibold"
            >
              Total
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {ROWS.map(({ count, label }) => {
            const bold = count === "closing";
            return (
              <tr key={count}>
                <th
                  scope="row"
                  className={`${ROW_HEADING_CELL} ${bold ? "font-semibold" : "font-medium"}`}
                >
                  {label}
                </th>
                {gases.map((column) => (
                  <CountCell key={column.gas.id} count={column[count]} bold={bold} />
                ))}
                <CountCell count={total[count]} startsGroup bold />
              </tr>
            );
          })}
        </tbody>
      </ReportTable>
    </div>
  );
}
