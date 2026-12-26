/** The one page open to someone who is not signed in. */
export const SIGN_IN_PATH = "/sign-in";

/** Today's activity and where the cylinders are: the first screen. */
export const DASHBOARD_PATH = "/";

/** The gases cylinders are counted by. */
export const GASES_PATH = "/gases";

/** Where admins add, rename and delete companies. */
export const COMPANIES_PATH = "/companies";

/** Every bill, a page at a time. */
export const BILLS_PATH = "/bills";

/** Where a dispatch bill is entered, copied from paper. */
export const NEW_BILL_PATH = "/bills/new";

/** Where an admin adds cylinders to the business or writes them off. */
export const ADD_OR_WRITE_OFF_PATH = "/bills/add-or-write-off";

/** The page of one bill. */
export function billPath(billId: string): string {
  return `${BILLS_PATH}/${billId}`;
}

/** Where a posted bill is corrected. */
export function correctBillPath(billId: string): string {
  return `${billPath(billId)}/correct`;
}

/** Customers. */
export const PARTIES_PATH = "/parties";

/** Where a party is added. */
export const NEW_PARTY_PATH = "/parties/new";

/** The page of one party. */
export function partyPath(partyId: string): string {
  return `${PARTIES_PATH}/${encodeURIComponent(partyId)}`;
}

/** Where the customer picker and the pending lookup are answered. */
export const RETURN_LOOKUP_PATH = "/returns/lookup";

/** What customers have yet to return, the longest out first. */
export const PENDING_RETURNS_PATH = "/returns/pending";

/** Returned cylinders that have yet to be matched to a bill. */
export const UNMATCHED_RETURNS_PATH = "/returns/unmatched";

/** Where opening stock is entered and listed. */
export const OPENING_STOCK_PATH = "/bills/opening-stock/new";

/** Where the cylinders were on a day. */
export const STOCK_REPORT_PATH = "/reports/stock";

/** What came into the shop and went out of it on a day. */
export const DAY_LEDGER_PATH = "/reports/ledger";

/** What every customer held on a day. */
export const BALANCE_REGISTER_PATH = "/reports/party-balance";

/** A statement of one customer's cylinders over a range of dates. */
export const STOCK_CARD_PATH = "/reports/holdings";

/** Where the offline backup is downloaded from. It gives a file, not a page. */
export const BACKUP_PATH = "/backup";

/** The stock card of this party. */
export function stockCardPath(partyId: string): string {
  return `${STOCK_CARD_PATH}?${new URLSearchParams({ partyId }).toString()}`;
}
