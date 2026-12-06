import type { UnmatchedList, UnmatchedListQuery } from "@gasflow/shared";
import type { Database, Transaction } from "../database";
import { fromDatabaseDate } from "../database-date";
import { Prisma } from "../generated/prisma/client";
import { Refusal } from "../refusal";
import { findSharedNumbers } from "./shared-numbers";

// Cylinders that came back beyond everything pending, and have yet to be matched
// to a bill. They are what the lines of posted returns hold beyond their
// allocations, and are never stored apart from those.

const PAGE_SIZE = 50;

/** Each line of a posted return, with how much of it no allocation covers. */
const RETURN_LINES = Prisma.sql`
  SELECT l.id AS line_id, l.line_no, l.gas_id,
         b.id AS return_id, b.from_party_id AS customer_id, b.number, b.date, b.entered_at,
         c.id AS challan_id, c.number AS challan_number, c.date AS challan_date,
         l.quantity - COALESCE((
           SELECT SUM(a.quantity) FROM allocations a WHERE a.clearing_line_id = l.id
         ), 0)::int AS unmatched
    FROM bills b
    JOIN bill_lines l ON l.bill_id = b.id
    LEFT JOIN bills c ON c.id = b.challan_id
   WHERE b.status = 'posted' AND b.type = 'return_from_customer'
`;

/** The lines of a posted return that have cylinders of the gas unmatched, in their order on it. */
export function findUnmatchedLines(
  tx: Transaction,
  returnId: string,
  gasId: string,
): Promise<{ lineId: string; unmatched: number }[]> {
  return tx.$queryRaw<{ lineId: string; unmatched: number }[]>`
    WITH lines AS (${RETURN_LINES})
    SELECT line_id AS "lineId", unmatched
      FROM lines
     WHERE return_id = ${returnId}::uuid AND gas_id = ${gasId}::uuid AND unmatched > 0
     ORDER BY line_no
  `;
}

/**
 * What a customer has returned that is matched to no bill, of each gas there is
 * any of, in the order of the gases.
 */
export function countUnmatchedOf(
  tx: Transaction,
  customerId: string,
): Promise<{ gasName: string; quantity: number }[]> {
  return tx.$queryRaw<{ gasName: string; quantity: number }[]>`
    WITH lines AS (${RETURN_LINES})
    SELECT g.name::text AS "gasName", SUM(r.unmatched)::int AS quantity
      FROM lines r JOIN gases g ON g.id = r.gas_id
     WHERE r.customer_id = ${customerId}::uuid
     GROUP BY g.id
    HAVING SUM(r.unmatched) > 0
     ORDER BY g.sort_order, g.name
  `;
}

export function noSuchReturn(): Refusal {
  return new Refusal(404, "There is no such return.");
}

/**
 * One page of the unmatched cylinders of each return and gas, from the customer
 * named or from any, the oldest return first.
 */
export async function listUnmatched(
  db: Database,
  { customerId, page }: UnmatchedListQuery,
): Promise<UnmatchedList> {
  const asked = customerId ? Prisma.sql`r.customer_id = ${customerId}::uuid` : Prisma.sql`TRUE`;
  const unmatched = Prisma.sql`
    WITH lines AS (${RETURN_LINES})
    SELECT r.return_id AS "returnId", r.number::text AS number, r.date,
           r.challan_id AS "challanId", r.challan_number::text AS "challanNumber", r.challan_date AS "challanDate",
           p.id AS "customerId", p.name::text AS "customerName",
           g.id AS "gasId", g.name::text AS "gasName",
           SUM(r.unmatched)::int AS quantity
      FROM lines r
      JOIN parties p ON p.id = r.customer_id
      JOIN gases g ON g.id = r.gas_id
     WHERE ${asked}
     GROUP BY r.return_id, r.number, r.date, r.entered_at, r.challan_id, r.challan_number, r.challan_date, p.id, p.name, g.id, g.name
    HAVING SUM(r.unmatched) > 0
  `;
  const [rows, [{ total }]] = await Promise.all([
    db.$queryRaw<Row[]>`
      ${unmatched}
      ORDER BY r.date, r.entered_at, r.return_id, MIN(r.line_no)
      LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}
    `,
    db.$queryRaw<[{ total: number }]>`
      SELECT COUNT(*)::int AS total FROM (${unmatched}) AS unmatched
    `,
  ]);
  const shared = await findSharedNumbers(
    db,
    rows.flatMap((row) => row.challanNumber ?? []),
  );
  return {
    rows: rows.map((row) => ({
      return: {
        id: row.returnId,
        number: row.number,
        // A return is numbered by the app, so no other shares it.
        numberShared: false,
        date: fromDatabaseDate(row.date),
        challan: row.challanId
          ? {
              id: row.challanId,
              number: row.challanNumber!,
              date: fromDatabaseDate(row.challanDate!),
              numberShared: shared.has(row.challanNumber!.toLowerCase()),
            }
          : null,
      },
      customer: { id: row.customerId, name: row.customerName },
      gas: { id: row.gasId, name: row.gasName },
      quantity: row.quantity,
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

interface Row {
  returnId: string;
  number: string;
  date: Date;
  challanId: string | null;
  challanNumber: string | null;
  challanDate: Date | null;
  customerId: string;
  customerName: string;
  gasId: string;
  gasName: string;
  quantity: number;
}
