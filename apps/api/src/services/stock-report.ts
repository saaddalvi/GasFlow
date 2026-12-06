import { type BillParty, type StockReport, type StockReportRow } from "@gasflow/shared";
import { today, type Clock } from "../clock";
import type { Database, Transaction } from "../database";
import { listGases } from "./gases";
import { MOVEMENTS } from "./holdings";
import { getStartDate } from "./setup";

/**
 * Where the cylinders of each gas were at the end of a day, worked out from the
 * posted bills. No count is stored anywhere.
 */
export async function reportStock(
  db: Database,
  clock: Clock,
  date: string = today(clock),
): Promise<StockReport> {
  const startDate = await getStartDate(db);
  if (!startDate || date < startDate) {
    return { date, startDate, rows: [] };
  }
  return { date, startDate, rows: await findStockRows(db, date) };
}

/**
 * Where the cylinders of each gas were at the end of the date, or where every
 * posted bill leaves them if none is given: one row for each gas in use, and for
 * each retired one that is still of interest, which by default means that there
 * are cylinders of it anywhere.
 */
export async function findStockRows(
  db: Database | Transaction,
  date?: string,
  ofInterest: (row: StockReportRow) => boolean = hasCylinders,
): Promise<StockReportRow[]> {
  // The gases are read after the counts, so that every counted gas is among
  // them, even one added and used in the meantime.
  const counts = await countCylinders(db, date);
  const gases = await listGases(db, { retired: true });
  const rows = new Map<string, StockReportRow>(
    gases.map(({ id, name }) => [id, emptyRow({ id, name })]),
  );
  for (const { gasId, holder, quantity } of counts) {
    // Every line names a gas, and gases are never deleted.
    const row = rows.get(gasId)!;
    if (holder === "shop") {
      row.shop += quantity;
    } else {
      row.customers += quantity;
    }
    row.total += quantity;
  }
  const retired = new Set(gases.filter((gas) => !gas.active).map((gas) => gas.id));
  return [...rows.values()].filter((row) => !retired.has(row.gas.id) || ofInterest(row));
}

interface Count {
  gasId: string;
  holder: BillParty["type"];
  quantity: number;
}

/**
 * What the shop and customers had at the end of the day, or counting
 * every posted bill if none is given: each gains what posted bills bring to it
 * and loses what they take away. The world outside the business holds nothing
 * that is counted.
 */
function countCylinders(db: Database | Transaction, date?: string): Promise<Count[]> {
  return db.$queryRaw<Count[]>`
    SELECT m.gas_id AS "gasId",
           p.type::text AS holder,
           SUM(m.quantity)::int AS quantity
      FROM (${MOVEMENTS}) m JOIN parties p ON p.id = m.party_id
     WHERE m.date <= COALESCE(${date ?? null}::date, m.date)
     GROUP BY m.gas_id, p.type
  `;
}

function emptyRow(gas: StockReportRow["gas"]): StockReportRow {
  return { gas, shop: 0, customers: 0, total: 0 };
}

/** Whether the shop has any of the gas, or fewer than none. */
export function hasAtShop({ shop }: StockReportRow): boolean {
  return shop !== 0;
}

function hasCylinders(row: StockReportRow): boolean {
  return hasAtShop(row) || row.customers !== 0;
}
