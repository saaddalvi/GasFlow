import { cookies } from "next/headers";

const COOKIE = "company";

/** As long as a browser will keep a cookie. */
const FOUR_HUNDRED_DAYS = 400 * 24 * 60 * 60;

// The company chosen last, in this browser. It fills in the company of an address that
// lacks one, and is read for nothing else: a page goes by its address.

/** The id of the company chosen last, which may have been deleted since. */
export async function rememberedCompanyId(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

/** Remembers a company. Only a Server Function can. */
export async function setRememberedCompany(companyId: string): Promise<void> {
  const jar = await cookies();
  // Setting it loads the page again, even to what it was.
  if (jar.get(COOKIE)?.value !== companyId) {
    jar.set(COOKIE, companyId, { maxAge: FOUR_HUNDRED_DAYS, httpOnly: true, sameSite: "lax" });
  }
}
