import {
  balanceRegisterQuerySchema,
  type Dashboard,
  type RegisterParty,
  type StockReportRow,
} from "@gasflow/shared";
import { balanceRegisterSearch } from "@/lib/balance-register-search";
import { BALANCE_REGISTER_PATH, STOCK_REPORT_PATH } from "@/lib/routes";
import { BigCount, CardLabel, counted, GasChips, LinkCard, Section } from "./parts";

/** The register narrowed to the holdings of one type of party. */
function registerHref(type: RegisterParty["type"]): string {
  const query = { ...balanceRegisterQuerySchema.omit({ companyId: true }).parse({}), type };
  return `${BALANCE_REGISTER_PATH}?${balanceRegisterSearch(query)}`;
}

/** Where every cylinder is as of today. */
export function Cylinders({ dashboard: { cylinders } }: { dashboard: Dashboard }) {
  const { total, shop, customers, gases } = cylinders;
  /** One figure of the stock report's, gas by gas. */
  const byGas = (count: (row: StockReportRow) => number) =>
    gases.map((row) => ({ gas: row.gas, quantity: count(row) }));

  return (
    <Section label="Your cylinders">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <LinkCard href={STOCK_REPORT_PATH}>
          <CardLabel>Total cylinders</CardLabel>
          <BigCount count={total} />
          <span className="block text-sm text-slate-500">The shop and customers</span>
          <GasChips gases={byGas((row) => row.total)} />
        </LinkCard>
        <LinkCard href={STOCK_REPORT_PATH}>
          <CardLabel>Shop stock</CardLabel>
          <BigCount count={shop} />
          <span className="block text-sm text-slate-500">At the shop</span>
          <GasChips gases={byGas((row) => row.shop)} />
        </LinkCard>
        <LinkCard href={registerHref("customer")}>
          <CardLabel>With customers</CardLabel>
          <BigCount count={customers.held} />
          <span className="block text-sm text-slate-500">
            {counted(customers.parties, "customer")}
          </span>
          <GasChips gases={byGas((row) => row.customers)} />
        </LinkCard>
      </div>
    </Section>
  );
}
