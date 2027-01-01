import { auth } from "@clerk/nextjs/server";
import {
  billListQuerySchema,
  billStatusSchema,
  billTypeSchema,
  BILL_TYPE_NAMES,
  type BillList,
  BILL_STATUS_NAMES,
} from "@gasflow/shared";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { loadCompanyWith } from "../load-company";
import { SearchForm } from "@/components/search-form";
import { Link } from "@/components/link";
import { BillTable } from "@/components/bill-table";
import { buttonStyles } from "@/components/button-styles";
import { EmptyState } from "@/components/empty-state";
import { CheckboxField, Field, SelectField } from "@/components/fields";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { EmptyPage, Pagination } from "@/components/pagination";
import { fetchBills, fetchMe, orNull } from "@/lib/api";
import { billListSearch, type BillFilters } from "@/lib/bill-list-search";
import { ADD_OR_WRITE_OFF_PATH, BILLS_PATH, NEW_BILL_PATH, OPENING_STOCK_PATH } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Bills · GasFlow",
};

// One party's bills are listed on its own page, as nothing here shows that choice.
const filtersSchema = billListQuerySchema.omit({ companyId: true, partyId: true });

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  // An address typed by hand that asks for nonsense gets the first page.
  const asked = filtersSchema.safeParse(await searchParams);
  const query = asked.data ?? filtersSchema.parse({});
  const [[inCompany, list], me] = await Promise.all([
    loadCompanyWith(BILLS_PATH, searchParams, (companyId) => fetchBills({ ...query, companyId })),
    orNull(fetchMe()),
  ]);
  if (!inCompany.companyId) {
    return inCompany.instead;
  }
  const { companyId } = inCompany;

  return (
    <InCompany {...inCompany}>
      <div className="space-y-6">
        <PageHeading title="Bills" subtitle="The newest date first.">
          <div className="flex flex-wrap gap-2">
            <Link href={OPENING_STOCK_PATH} className={buttonStyles.secondary}>
              Opening stock
            </Link>
            {/* Only admins are offered it. The page and the API refuse everyone else. */}
            {me?.isAdmin && (
              <Link href={ADD_OR_WRITE_OFF_PATH} className={buttonStyles.secondary}>
                Add or write off cylinders
              </Link>
            )}
            <Link href={NEW_BILL_PATH} className={buttonStyles.primary}>
              + New bill
            </Link>
          </div>
        </PageHeading>
        {/* Starts afresh when the address changes, so that the box matches it. */}
        <Filters key={`${companyId} ${billListSearch(query)}`} query={query} />
        {list ? (
          <Results list={list} query={query} />
        ) : (
          <LoadError>
            The bills could not be loaded. Check that the API is running, then reload the page.
          </LoadError>
        )}
      </div>
    </InCompany>
  );
}

/** Narrows the list. What is chosen goes into the address. */
function Filters({ query }: { query: BillFilters }) {
  return (
    <SearchForm action={BILLS_PATH} className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Challan No"
          name="number"
          type="search"
          defaultValue={query.number}
          hint="An automatic number counts as one."
        />
        <Field
          label="Slip number"
          name="slipNumber"
          type="search"
          defaultValue={query.slipNumber}
          hint="Noted on a customer's return."
        />
        <Field label="Party name" name="party" type="search" defaultValue={query.party} />
        <SelectField label="Type" name="type" defaultValue={query.type ?? ""}>
          <option value="">All types</option>
          {billTypeSchema.options.map((type) => (
            <option key={type} value={type}>
              {BILL_TYPE_NAMES[type]}
            </option>
          ))}
        </SelectField>
        <SelectField label="Status" name="status" defaultValue={query.status ?? ""}>
          <option value="">Posted and cancelled</option>
          {billStatusSchema.options.map((status) => (
            <option key={status} value={status}>
              {BILL_STATUS_NAMES[status]}
            </option>
          ))}
        </SelectField>
        <DateFilter label="From date" name="from" defaultValue={query.from} />
        <DateFilter label="To date" name="to" defaultValue={query.to} />
        <DateFilter
          label="Entered on"
          name="enteredOn"
          defaultValue={query.enteredOn}
          hint="The day it was entered, whatever its date."
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <CheckboxField
          label="Only dispatches with cylinders pending"
          name="pending"
          value="true"
          defaultChecked={query.pending}
        />
        <div className="flex items-center gap-3">
          <button type="submit" className={buttonStyles.secondary}>
            Search
          </button>
          <Link href={BILLS_PATH} className="text-sm text-slate-500 hover:text-slate-700">
            Reset
          </Link>
        </div>
      </div>
    </SearchForm>
  );
}

/** One end of a range of dates. The bounds keep out a year that cannot be searched. */
function DateFilter(props: { label: string; name: string; defaultValue?: string; hint?: string }) {
  return <Field {...props} type="date" min="0001-01-01" max="9999-12-31" />;
}

function Results({
  list: { bills, total, page, pageSize },
  query,
}: {
  list: BillList;
  query: BillFilters;
}) {
  const pageHref = (to: number) => `${BILLS_PATH}?${billListSearch({ ...query, page: to })}`;
  if (total === 0) {
    const narrowed = billListSearch({ ...query, page: 1 }) !== "";
    return (
      <EmptyState>{narrowed ? "No bills match." : "No bills have been entered yet."}</EmptyState>
    );
  }
  if (bills.length === 0) {
    return <EmptyPage firstPageHref={pageHref(1)} />;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-slate-700 tabular-nums">
        {total === 1 ? "1 bill" : `${total} bills`}
      </p>
      <BillTable bills={bills} />
      <Pagination
        page={page}
        pageSize={pageSize}
        shown={bills.length}
        total={total}
        pageHref={pageHref}
      />
    </div>
  );
}
