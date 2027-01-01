import type { Party } from "@gasflow/shared";

/** What can tell one customer from another of the same name. */
export type PartyDetails = Partial<Pick<Party, "mobile" | "contactPerson" | "address">>;

/** A customer's details on one line, or an empty string if none are known. */
export function partyDetail({ mobile, contactPerson, address }: PartyDetails): string {
  return [mobile, contactPerson, address?.replace(/\s*\n\s*/g, ", ")].filter(Boolean).join(" · ");
}

/**
 * The details to list under a customer's name. One with none says so when another
 * listed has the same name, so that the two do not read alike.
 */
export function listedDetail(
  party: PartyDetails & { id: string; name: string },
  listed: { id: string; name: string }[],
): string {
  const detail = partyDetail(party);
  if (detail) return detail;
  const name = party.name.toLowerCase();
  const shared = listed.some((other) => other.id !== party.id && other.name.toLowerCase() === name);
  return shared ? "No mobile, contact person or address" : "";
}
