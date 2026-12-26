import {
  ADD_OR_WRITE_OFF_PATH,
  BALANCE_REGISTER_PATH,
  BILLS_PATH,
  DASHBOARD_PATH,
  NEW_BILL_PATH,
  NEW_PARTY_PATH,
  OPENING_STOCK_PATH,
  PARTIES_PATH,
  PENDING_RETURNS_PATH,
  STOCK_CARD_PATH,
  STOCK_REPORT_PATH,
  UNMATCHED_RETURNS_PATH,
} from "./routes";

// Which company a page is for is in its address, so that a tab stays in its company
// whatever another tab does.

/** What the company is called in an address, on the web app and the API alike. */
export const COMPANY_PARAM = "companyId";

/** The lists, reports and forms that belong to one company, unless narrowed to a party. */
const COMPANY_PATHS = new Set([
  DASHBOARD_PATH,
  BILLS_PATH,
  NEW_BILL_PATH,
  ADD_OR_WRITE_OFF_PATH,
  OPENING_STOCK_PATH,
  PARTIES_PATH,
  NEW_PARTY_PATH,
  PENDING_RETURNS_PATH,
  UNMATCHED_RETURNS_PATH,
  STOCK_REPORT_PATH,
  BALANCE_REGISTER_PATH,
  STOCK_CARD_PATH,
]);

/** Stands in for this app's own origin, which reading an address needs and never shows. */
const HERE = "http://here";

function read(address: string): URL {
  return new URL(address, HERE);
}

function write({ pathname, search, hash }: URL): string {
  return pathname + search + hash;
}

/**
 * Whether an address needs a company. One record, or a card of one party, takes the
 * record's own, and the pages that cover everything take none.
 */
export function isOfOneCompany(address: string): boolean {
  const { pathname, searchParams } = read(address);
  return (
    COMPANY_PATHS.has(pathname) && !(pathname === STOCK_CARD_PATH && searchParams.has("partyId"))
  );
}

/** The address in this company, if it needs one and one is known. */
export function inCompany(address: string, companyId: string | undefined): string {
  if (!companyId || !isOfOneCompany(address)) {
    return address;
  }
  return withCompany(address, companyId);
}

/** The address naming this company, in place of any it named. */
export function withCompany(address: string, companyId: string): string {
  const url = read(address);
  url.searchParams.delete(COMPANY_PARAM);
  url.searchParams.set(COMPANY_PARAM, companyId);
  return write(url);
}

/**
 * Where choosing another company leads from an address: the same page without its
 * filters, or the list a record is in. Null to stay, on a page that covers everything.
 */
export function whereSwitchingGoes(address: string, companyId: string): string | null {
  const { pathname } = read(address);
  if (COMPANY_PATHS.has(pathname)) {
    return inCompany(pathname, companyId);
  }
  const list = [BILLS_PATH, PARTIES_PATH].find((path) => pathname.startsWith(`${path}/`));
  return list ? inCompany(list, companyId) : null;
}

/** The address if it is one of this app's, and otherwise the dashboard's. */
export function localAddress(address: string): string {
  const url = read(address);
  // Two slashes at the start would lead to another site.
  return url.origin === HERE && !url.pathname.startsWith("//") ? write(url) : DASHBOARD_PATH;
}
