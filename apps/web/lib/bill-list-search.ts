import type { BillListQuery } from "@gasflow/shared";

/** What narrows a company's bill list. */
export type BillFilters = Omit<BillListQuery, "companyId">;

/** The part of a query string that narrows the bill list, on the web app and the API alike. */
export function billListSearch({ pending, page, ...filters }: BillFilters): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value) query.set(name, value);
  }
  if (pending) query.set("pending", "true");
  if (page > 1) query.set("page", String(page));
  return query.toString();
}
