import type { PartyListQuery } from "@gasflow/shared";

/** What narrows a company's party list. */
export type PartyFilters = Omit<PartyListQuery, "companyId">;

/** The part of a query string that narrows the party list, on the web app and the API alike. */
export function partyListSearch({ search, named, type, inactive, page }: PartyFilters): string {
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  if (named) query.set("named", named);
  if (type) query.set("type", type);
  if (inactive) query.set("inactive", "true");
  if (page > 1) query.set("page", String(page));
  return query.toString();
}
