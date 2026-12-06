import { CHALLAN_TYPES } from "@gasflow/shared";
import type { Database, Transaction } from "../database";

// Whether a challan number reads with its date is not stored. It is worked out from
// the posted dispatch bills whenever a screen or report is built, so that cancelling
// one of two bills that share a number changes how the other reads.

/** Which of these challan numbers more than one posted dispatch bill has. */
export async function findSharedNumbers(
  db: Database | Transaction,
  numbers: Iterable<string>,
): Promise<Set<string>> {
  const asked = [...new Set(numbers)];
  if (asked.length === 0) {
    return new Set();
  }
  const counts = await db.bill.groupBy({
    by: ["number"],
    where: { type: { in: [...CHALLAN_TYPES] }, status: "posted", number: { in: asked } },
    _count: { _all: true },
  });
  // The number is case-insensitive in the database, so compare it as typed there.
  return new Set(
    counts.filter((row) => row._count._all > 1).map((row) => row.number.toLowerCase()),
  );
}

/** Whether a bill of this type with this number reads with its date. */
export function isNumberShared(
  shared: Set<string>,
  { type, number }: { type: string; number: string },
): boolean {
  return (CHALLAN_TYPES as readonly string[]).includes(type) && shared.has(number.toLowerCase());
}
