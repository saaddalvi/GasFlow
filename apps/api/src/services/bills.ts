import {
  addDays,
  indianDayStart,
  billContentSchema,
  PARTY_TYPES,
  type Bill,
  type BillContent,
  type BillListQuery,
  type Company,
  type OpeningStockListQuery,
  type OpeningStockPartiesQuery,
} from "@gasflow/shared";
import { containing, type Database, type Transaction } from "../database";
import { fromDatabaseDate, toDatabaseDate } from "../database-date";
import type { Prisma } from "../generated/prisma/client";
import { Refusal } from "../refusal";
import { COMPANY, refuseUnknownCompany } from "./companies";
import {
  countChallanEmpties,
  countDispatchReturns,
  findPendingDispatchIds,
  getBillReturns,
  getChallanEmpties,
} from "./pending";

// Reading bills. Only the ledger changes them.

const PAGE_SIZE = 50;

/** The opening stock that counts. A party has at most one. */
export const POSTED_OPENING_STOCK = { type: "opening_stock", status: "posted" } as const;

/** A bill with everything on it. */
export async function getBill(db: Database, billId: string): Promise<Bill> {
  const bill = await db.bill.findUnique({
    where: { id: billId },
    select: {
      ...SUMMARY,
      ...CONTENT,
      ...SIDES_AND_COMPANY,
      slipNumber: true,
      challan: { select: { id: true, number: true } },
      enteredBy: { select: STAFF },
      enteredAt: true,
      cancelReason: true,
      cancelNotes: true,
      cancelledBy: { select: STAFF },
      cancelledAt: true,
      revisions: {
        select: { content: true, replacedBy: { select: STAFF }, replacedAt: true },
        orderBy: { version: "asc" },
      },
    },
  });
  if (!bill) {
    throw noSuchBill();
  }
  const { enteredAt, cancelReason, cancelNotes, cancelledBy, cancelledAt, revisions, ...rest } =
    bill;
  const last = revisions.at(-1);
  return {
    ...asReported(rest),
    company: companyOf(bill),
    enteredAt: enteredAt.toISOString(),
    lastCorrection: last
      ? { correctedBy: last.replacedBy, correctedAt: last.replacedAt.toISOString() }
      : null,
    // Each version was saved by whoever replaced the one before it, and the first
    // by whoever entered the bill.
    earlierVersions: revisions.map(({ content }, index) => {
      const before = revisions[index - 1];
      return {
        ...billContentSchema.parse(content),
        savedBy: before?.replacedBy ?? rest.enteredBy,
        savedAt: (before?.replacedAt ?? enteredAt).toISOString(),
      };
    }),
    // A cancelled bill has a reason, someone who gave it and a time, by a check
    // in the database. No other bill has any of them.
    cancellation:
      rest.status === "cancelled"
        ? {
            reason: cancelReason!,
            notes: cancelNotes,
            cancelledBy: cancelledBy!,
            cancelledAt: cancelledAt!.toISOString(),
          }
        : null,
    returns: await getBillReturns(db, bill),
    empties: await getChallanEmpties(db, billId),
  };
}

/** What a bill says now that a correction can change, as the API reports it. */
export async function readContent(tx: Transaction, billId: string): Promise<BillContent> {
  const where = { id: billId };
  const { fromParty, toParty, ...columns } = CONTENT;
  // One relation at a time, since a transaction's one connection cannot run the
  // queries for several side by side.
  const bill = {
    ...(await tx.bill.findUniqueOrThrow({ where, select: columns })),
    ...(await tx.bill.findUniqueOrThrow({ where, select: { fromParty } })),
    ...(await tx.bill.findUniqueOrThrow({ where, select: { toParty } })),
  };
  const returned = await tx.bill.findFirst({
    where: { challanId: billId, status: "posted" },
    select: {
      lines: {
        select: { quantity: true, gas: { select: { id: true, name: true } } },
        orderBy: { lineNo: "asc" },
      },
    },
  });
  return billContentSchema.parse({ ...asReported(bill), emptiesReturned: returned?.lines ?? [] });
}

/**
 * One page of a company's bills and every shop bill, of either status unless one is
 * asked for, the newest first.
 */
export async function listBills(db: Database, query: BillListQuery) {
  const { page } = query;
  await refuseUnknownCompany(db, query.companyId);
  const where = await whereAsked(db, query);
  // Not in a transaction, whose one connection cannot run the queries for a
  // bill's parties and lines side by side.
  const [bills, total] = await Promise.all([
    db.bill.findMany({
      where,
      select: SUMMARY,
      // The id keeps bills entered at one moment in the same order on every page.
      orderBy: [{ date: "desc" }, { enteredAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.bill.count({ where }),
  ]);
  const ids = bills.map((bill) => bill.id);
  const counts = await countDispatchReturns(db, ids);
  const empties = await countChallanEmpties(db, ids);
  return {
    bills: bills.map((bill) => ({
      ...asReported(bill),
      company: companyOf(bill),
      returns: counts.get(bill.id) ?? null,
      emptiesReturned: bill.type === "dispatch" ? (empties.get(bill.id) ?? 0) : null,
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

/**
 * How many bills the list gives for the same query, on all its pages together, and
 * when the last of them was entered, or null if there are none.
 */
export async function countBills(
  db: Database,
  query: BillListQuery,
): Promise<{ count: number; lastEnteredAt: string | null }> {
  const { _count, _max } = await db.bill.aggregate({
    where: await whereAsked(db, query),
    _count: true,
    _max: { enteredAt: true },
  });
  return { count: _count, lastEnteredAt: _max.enteredAt?.toISOString() ?? null };
}

/** The bills that meet everything asked of them. */
async function whereAsked(
  db: Database,
  {
    companyId,
    number,
    slipNumber,
    type,
    party,
    partyId,
    from,
    to,
    enteredOn,
    status,
    pending,
  }: BillListQuery,
): Promise<Prisma.BillWhereInput> {
  // The shop is on nearly every bill, so its name finds none of them.
  const partyNamed = party
    ? { type: { in: [...PARTY_TYPES] }, name: containing(party) }
    : undefined;
  return {
    // A challan's empties are listed on the challan, not as a bill of their own.
    challanId: null,
    id: pending ? { in: await findPendingDispatchIds(db) } : undefined,
    number: number ? containing(number) : undefined,
    slipNumber: slipNumber ? containing(slipNumber) : undefined,
    type,
    status,
    date: {
      gte: from && toDatabaseDate(from),
      lte: to && toDatabaseDate(to),
    },
    enteredAt: enteredOn ? enteredDuring(enteredOn) : undefined,
    // Each of these is met by either side of a bill, or by both.
    AND: [
      { OR: [{ fromParty: { companyId } }, { toParty: { companyId } }, SHOP_BILL] },
      partyNamed ? { OR: [{ fromParty: partyNamed }, { toParty: partyNamed }] } : {},
      partyId ? { OR: [{ fromPartyId: partyId }, { toPartyId: partyId }] } : {},
    ],
  };
}

/**
 * What makes a bill a shop bill: neither side is a customer. The shop being on one
 * side is not enough, as it is on every dispatch too.
 */
const SHOP_BILL = {
  AND: [
    { OR: [{ fromPartyId: null }, { fromParty: { type: "shop" } }] },
    { OR: [{ toPartyId: null }, { toParty: { type: "shop" } }] },
  ],
} satisfies Prisma.BillWhereInput;

/** A company's customers, and the shop that every company shares. */
function customersAndShop(companyId: string) {
  return { OR: [{ companyId }, { type: "shop" }] } satisfies Prisma.PartyWhereInput;
}

/** The moments of the date in India, for narrowing bills by when they were entered. */
function enteredDuring(date: string): Prisma.DateTimeFilter<"Bill"> {
  return { gte: indianDayStart(date), lt: indianDayStart(addDays(date, 1)) };
}

/** One page of the posted opening stock of a company's customers and the shop, by party name. */
export async function listOpeningStock(db: Database, { companyId, page }: OpeningStockListQuery) {
  await refuseUnknownCompany(db, companyId);
  const where = { ...POSTED_OPENING_STOCK, toParty: customersAndShop(companyId) };
  // Not in a transaction, whose one connection cannot run the queries for a
  // bill's party, lines and staff side by side.
  const [bills, total] = await Promise.all([
    db.bill.findMany({
      where,
      select: {
        id: true,
        number: true,
        date: true,
        toParty: { select: PARTY },
        lines: { select: { quantity: true } },
        enteredBy: { select: STAFF },
        enteredAt: true,
      },
      // The id keeps parties of one name in the same order on every page.
      orderBy: [{ toParty: { name: "asc" } }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.bill.count({ where }),
  ]);
  const entries = bills.map(({ toParty, lines, date, enteredAt, ...bill }) => ({
    ...bill,
    date: fromDatabaseDate(date),
    party: toParty,
    quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    enteredAt: enteredAt.toISOString(),
  }));
  return { entries, total, page, pageSize: PAGE_SIZE };
}

/**
 * The parties whose opening stock can still be entered: the shop first, then the
 * company's active customers by name.
 */
export async function listOpeningStockParties(
  db: Database,
  { companyId }: OpeningStockPartiesQuery,
) {
  await refuseUnknownCompany(db, companyId);
  const parties = await db.party.findMany({
    where: {
      ...customersAndShop(companyId),
      active: true,
      billsTo: { none: POSTED_OPENING_STOCK },
    },
    select: PARTY,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return [
    ...parties.filter((party) => party.type === "shop"),
    ...parties.filter((party) => party.type !== "shop"),
  ];
}

export function noSuchBill(): Refusal {
  return new Refusal(404, "There is no such bill.");
}

interface OfCompany {
  company: Company | null;
}

/**
 * The company of the customer a bill names, or null for a shop bill. Only a customer
 * has a company, and a bill names one customer at most.
 */
function companyOf({
  fromParty,
  toParty,
}: {
  fromParty: OfCompany | null;
  toParty: OfCompany | null;
}): Company | null {
  return fromParty?.company ?? toParty?.company ?? null;
}

/** A bill's own columns as the API names them: a plain date, and who is on each side. */
function asReported<Row extends { date: Date; fromParty: unknown; toParty: unknown }>({
  date,
  fromParty,
  toParty,
  ...rest
}: Row) {
  return {
    ...rest,
    date: fromDatabaseDate(date),
    from: fromParty as Row["fromParty"],
    to: toParty as Row["toParty"],
  };
}

/** The columns the API reports for a party named on a bill. */
const PARTY = { id: true, name: true, type: true } as const;

/** Both sides of a bill in those columns, with the company it takes from its customer. */
const SIDES_AND_COMPANY = {
  fromParty: { select: { ...PARTY, company: { select: COMPANY } } },
  toParty: { select: { ...PARTY, company: { select: COMPANY } } },
} as const;

/** The columns the API reports for whoever entered a bill. */
const STAFF = { id: true, displayName: true } as const;

/** The columns that hold what a correction can change. */
const CONTENT = {
  number: true,
  date: true,
  fromParty: { select: PARTY },
  toParty: { select: PARTY },
  notes: true,
  writeOffReason: true,
  lines: {
    select: {
      id: true,
      gas: { select: { id: true, name: true } },
      quantity: true,
    },
    orderBy: { lineNo: "asc" },
  },
} as const;

/** What a list of bills shows of each one. */
const SUMMARY = {
  id: true,
  type: true,
  number: true,
  date: true,
  status: true,
  ...SIDES_AND_COMPANY,
  writeOffReason: true,
  lines: CONTENT.lines,
} as const;
