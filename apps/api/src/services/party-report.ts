import {
  type PartyListQuery,
  type PartySummary,
  type PartyType,
  type ReportedParty,
} from "@gasflow/shared";
import type { Database } from "../database";
import { fromDatabaseDate } from "../database-date";
import { findHoldings, heldBy, sumHoldings } from "./holdings";
import { listParties } from "./parties";
import { findSharedNumbers, isNumberShared } from "./shared-numbers";

/** One page of the parties asked for, each with what it holds and its last bill. */
export async function reportParties(db: Database, query: PartyListQuery) {
  const { parties, ...page } = await listParties(db, query);
  const ids = parties.map((party) => party.id);
  const [holdings, lastBills, sums, active] = await Promise.all([
    findHoldings(db, ids),
    findLastBills(db, ids),
    sumHoldings(db),
    countActive(db),
  ]);
  return {
    ...page,
    parties: parties.map((party) => ({
      ...party,
      holding: heldBy(holdings.filter((holding) => holding.partyId === party.id)),
      lastBill: lastBills.get(party.id) ?? null,
    })),
    summary: { active, ...sums },
  };
}

type LastBill = NonNullable<ReportedParty["lastBill"]>;

/**
 * The latest-dated posted bill that names each of these parties, by the party's
 * id, and of those on one date the one entered last.
 */
async function findLastBills(db: Database, partyIds: string[]): Promise<Map<string, LastBill>> {
  const rows = await db.$queryRaw<
    (Omit<LastBill, "date" | "numberShared"> & { partyId: string; date: Date })[]
  >`
    SELECT DISTINCT ON (side.party_id)
           side.party_id AS "partyId", b.id, b.type::text AS type,
           b.number::text AS number, b.date
      FROM bills b
     CROSS JOIN LATERAL (VALUES (b.from_party_id), (b.to_party_id)) AS side (party_id)
     WHERE b.status = 'posted'
       -- A challan's empties are part of the challan.
       AND b.challan_id IS NULL
       AND (b.from_party_id = ANY(${partyIds}::uuid[]) OR b.to_party_id = ANY(${partyIds}::uuid[]))
       AND side.party_id = ANY(${partyIds}::uuid[])
     ORDER BY side.party_id, b.date DESC, b.entered_at DESC, b.id DESC
  `;
  const shared = await findSharedNumbers(
    db,
    rows.map((row) => row.number),
  );
  return new Map(
    rows.map(({ partyId, date, ...bill }) => [
      partyId,
      { ...bill, numberShared: isNumberShared(shared, bill), date: fromDatabaseDate(date) },
    ]),
  );
}

async function countActive(db: Database): Promise<PartySummary["active"]> {
  const counts = await db.party.groupBy({
    by: ["type"],
    where: { active: true },
    _count: true,
  });
  const of = (type: PartyType) => counts.find((count) => count.type === type)?._count ?? 0;
  return { customer: of("customer") };
}
