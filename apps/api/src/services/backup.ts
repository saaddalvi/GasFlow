import {
  addDays,
  BACKUP_DAYS_OF_BILLS,
  indianDate,
  REGISTER_PARTY_TYPES,
  type BillStatus,
  type BillType,
  type CancelReason,
  type Company,
  type RegisterParty,
  type Shop,
  type StockReportRow,
  type WriteOffReason,
} from "@gasflow/shared";
import type { Clock } from "../clock";
import type { Database, Transaction } from "../database";
import { fromDatabaseDate } from "../database-date";
import { COMPANY } from "./companies";
import { withHoldings } from "./holdings";
import { getShop } from "./shop";
import { findStockRows, hasAtShop } from "./stock-report";

/** Everything the offline backup says. */
export interface Backup {
  shop: Shop;
  generatedAt: Date;
  /** A row for each gas in use, and for each retired one the shop has any of. */
  stock: StockReportRow[];
  /** The earliest date a bill in the file may have. */
  billsFrom: string;
  /** The bills that name no customer, of either status dated from then on, the newest first. */
  shopBills: BackupBill[];
  /** Every company by name, those with nothing in them too. */
  companies: BackupCompany[];
}

/** A company, with what belongs to it alone. */
export interface BackupCompany extends Company {
  /** Its customers, inactive ones too, by name. */
  customers: BackupParty[];
  /** The bills that name them, chosen and ordered as the shop's are. */
  bills: BackupBill[];
}

/** A customer, with what it holds. */
export type BackupParty = RegisterParty & { notes: string | null };

/** A bill as the file shows it. */
export interface BackupBill {
  type: BillType;
  number: string;
  date: string;
  status: BillStatus;
  /** The name of whom the cylinders leave, or null when they join the business. */
  from: string | null;
  /** The name of who receives them, or null when they leave the business. */
  to: string | null;
  slipNumber: string | null;
  notes: string | null;
  writeOffReason: WriteOffReason | null;
  /** Set on cancelled bills, and only on those. */
  cancelReason: CancelReason | null;
  cancelNotes: string | null;
  lines: { gas: string; quantity: number }[];
}

/** What the records say now, to be kept for when they cannot be reached. */
export function readBackup(db: Database, clock: Clock): Promise<Backup> {
  const generatedAt = clock.now();
  const billsFrom = addDays(indianDate(generatedAt), 1 - BACKUP_DAYS_OF_BILLS);
  // One view of the database throughout, so that a bill saved meanwhile shows in
  // every part of the file or in none. A transaction's one connection runs one
  // query at a time.
  return db.$transaction(
    async (tx) => {
      const shop = await getShop(tx);
      const stock = await findStockRows(tx, {}, hasAtShop);
      const companies = await tx.company.findMany({ select: COMPANY, orderBy: { name: "asc" } });
      const customers = await findParties(tx);
      const bills = await findBills(tx, billsFrom);
      return {
        generatedAt,
        shop,
        stock,
        billsFrom,
        shopBills: bills.filter(({ companyId }) => companyId === null),
        companies: companies.map((company) => ({
          ...company,
          customers: customers.filter(({ companyId }) => companyId === company.id),
          bills: bills.filter(({ companyId }) => companyId === company.id),
        })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

/** The company something belongs to, or null for a shop bill. */
interface OfCompany {
  companyId: string | null;
}

async function findParties(tx: Transaction): Promise<(BackupParty & OfCompany)[]> {
  const parties = await tx.party.findMany({
    where: { type: { in: [...REGISTER_PARTY_TYPES] } },
    select: { id: true, type: true, name: true, active: true, notes: true, companyId: true },
    // The id keeps parties of one name in the same order in every file.
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const held = await withHoldings(tx, parties);
  // The query gives only these types.
  return held.map((party) => ({ ...party, type: party.type as BackupParty["type"] }));
}

/** The bills of either status dated no earlier than this, the newest first. */
async function findBills(tx: Transaction, from: string): Promise<(BackupBill & OfCompany)[]> {
  // In one query, with each bill's lines gathered into it.
  const bills = await tx.$queryRaw<(Omit<BackupBill, "date"> & OfCompany & { date: Date })[]>`
    SELECT b.type::text AS type, b.number::text AS number,
           b.date, b.status::text AS status, f.name::text AS "from", t.name::text AS "to",
           -- That of the customer it names, which is on one side at most.
           COALESCE(f.company_id, t.company_id) AS "companyId",
           b.slip_number AS "slipNumber", b.notes,
           b.write_off_reason::text AS "writeOffReason",
           b.cancel_reason::text AS "cancelReason", b.cancel_notes AS "cancelNotes",
           -- A challan written only to take empties back has no lines of its own.
           COALESCE((SELECT json_agg(
                     json_build_object('gas', g.name, 'quantity', l.quantity)
                     ORDER BY l.line_no)
              FROM bill_lines l JOIN gases g ON g.id = l.gas_id
             WHERE l.bill_id = b.id), '[]'::json) AS lines
      FROM bills b
      LEFT JOIN parties f ON f.id = b.from_party_id
      LEFT JOIN parties t ON t.id = b.to_party_id
     WHERE b.date >= ${from}::date
     ORDER BY b.date DESC, b.entered_at DESC, b.id DESC
  `;
  return bills.map(({ date, ...bill }) => ({ ...bill, date: fromDatabaseDate(date) }));
}
