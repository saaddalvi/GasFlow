import type { Company } from "@gasflow/shared";

/** The company a page is for, where to send the browser for it, or that staff must choose. */
export type WhichCompany =
  | { company: Company; sendOnTo?: undefined }
  | { company?: undefined; sendOnTo: Company }
  | { company?: undefined; sendOnTo?: undefined; ask: true };

/**
 * Works out the company of a page that needs one. Its address says which. When it
 * names none, or one there no longer is, the browser is sent on to the address of the
 * only company, or else of the one chosen last.
 */
export function whichCompany(
  companies: Company[],
  { asked, remembered }: { asked?: string; remembered?: string },
): WhichCompany {
  const withId = (id?: string) => companies.find((company) => company.id === id);
  const company = withId(asked);
  if (company) {
    return { company };
  }
  const sendOnTo = companies.length === 1 ? companies[0] : withId(remembered);
  return sendOnTo ? { sendOnTo } : { ask: true };
}
