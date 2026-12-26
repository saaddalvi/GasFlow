import { pendingBillName, type ChallanEmpties } from "@gasflow/shared";
import { Link } from "@/components/link";
import { billPath, UNMATCHED_RETURNS_PATH } from "@/lib/routes";

/**
 * The empties a dispatch bill took back: for each gas, how many, which earlier
 * bills they cleared and how many cleared none.
 */
export function Empties({ empties: { quantity, unmatched, gases } }: { empties: ChallanEmpties }) {
  return (
    <section aria-labelledby="empties-heading" className="max-w-2xl space-y-3">
      <h2 id="empties-heading" className="text-lg font-semibold">
        Empties returned
      </h2>
      <p className="text-sm font-medium tabular-nums">
        Empty returned {quantity} · Cleared {quantity - unmatched} · Unmatched {unmatched}
      </p>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-sm">
        {gases.map(({ gas, empty, cleared, unmatched: unmatchedOfGas }) => (
          <li key={gas.id} className="space-y-1 px-5 py-3">
            <p className="flex justify-between gap-4 font-semibold tabular-nums">
              <span>{gas.name}</span>
              <span>{empty} empty returned</span>
            </p>
            {cleared.map(({ bill, quantity: used }) => (
              <p key={bill.id} className="flex justify-between gap-4 tabular-nums">
                <span>
                  Cleared on{" "}
                  <Link href={billPath(bill.id)} className="text-brand-700 hover:underline">
                    {pendingBillName(bill)}
                  </Link>
                </span>
                <span>{used}</span>
              </p>
            ))}
            {unmatchedOfGas > 0 && (
              <p className="flex justify-between gap-4 tabular-nums text-amber-700">
                <span>
                  Unmatched, to be matched in{" "}
                  <Link href={UNMATCHED_RETURNS_PATH} className="underline">
                    Unmatched returns
                  </Link>
                </span>
                <span>{unmatchedOfGas}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
