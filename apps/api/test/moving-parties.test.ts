import { partyListSchema, partySchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency with a second company, a customer of the first, and the means to move one. */
async function start() {
  const agency = await startAgency();
  const { app, staff, get } = agency;
  const deccan = await agency.addCompany("Deccan Gases");
  const customer = await agency.addParty("customer", "City Hospital");

  /** Asks to change a party, as a staff member who isn't an admin. */
  const change = (party: { id: string }, payload: object) =>
    app.inject({
      method: "PATCH",
      url: `/api/parties/${party.id}`,
      headers: staff.headers,
      payload,
    });

  /** The party as its page shows it. */
  async function view(party: { id: string }) {
    return partySchema.parse((await get(`/api/parties/${party.id}`)).json());
  }

  return { ...agency, deccan, customer, change, view };
}

const HAS_BILLS = "City Hospital is named on a bill, so it cannot be moved to another company.";

test("any staff member moves a party that no bill names", async () => {
  const { deccan, customer, change, view } = await start();

  const response = await change(customer, { companyId: deccan.id });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ ...customer, company: deccan });
  expect(await view(customer)).toEqual({ ...customer, company: deccan });
});

test("a moved party is in the new company's lists and pickers, and not the old one's", async () => {
  const agency = await start();
  const { app, admin, company, deccan, customer, change, get, returnCustomers } = agency;
  expect((await change(customer, { companyId: deccan.id })).statusCode).toBe(200);

  const lists = async (asked: typeof company) => {
    const query = `companyId=${asked.id}`;
    const openingStock = await app.inject({
      method: "GET",
      url: `/api/opening-stock/parties?${query}`,
      headers: admin.headers,
    });
    return {
      parties: partyListSchema.parse((await get(`/api/parties?${query}`)).json()).parties,
      report: (await get(`/api/reports/parties?${query}`)).json<{ parties: object[] }>().parties,
      returns: (await returnCustomers("", asked)).customers,
      openingStock: openingStock
        .json<{ parties: { type: string }[] }>()
        .parties.filter(({ type }) => type === "customer"),
    };
  };

  expect(await lists(company)).toEqual({ parties: [], report: [], returns: [], openingStock: [] });
  const itself = [expect.objectContaining({ id: customer.id })];
  expect(await lists(deccan)).toEqual({
    parties: itself,
    report: itself,
    returns: itself,
    openingStock: itself,
  });
});

type Agency = Awaited<ReturnType<typeof start>>;

/** What can leave a bill that names the customer. */
const BILLS: [string, (agency: Agency) => Promise<unknown>][] = [
  ["a dispatch", ({ customer, dispatch }) => dispatch(customer.id)],
  [
    "a cancelled bill",
    async ({ customer, dispatch, cancel }) => cancel(await dispatch(customer.id)),
  ],
  ["opening stock", ({ customer, enter }) => enter(customer.id, [{ gas: "Argon", quantity: 2 }])],
  [
    "a return from before challans took empties back",
    ({ customer, receiveBeforeChallans, unmatchedRow }) =>
      receiveBeforeChallans(customer.id, [unmatchedRow("Argon", 2)]),
  ],
];

test.each(BILLS)("a party named on %s cannot be moved", async (_case, enterBill) => {
  const agency = await start();
  const { deccan, customer, change, view } = agency;
  await enterBill(agency);

  const response = await change(customer, { companyId: deccan.id, name: "City Care" });

  expect(response.json()).toMatchObject({ message: HAS_BILLS });
  expect(response.statusCode).toBe(409);
  // Nor is what came with the move changed.
  expect(await view(customer)).toEqual(customer);
});

test("a party with bills can be changed while naming the company it is in", async () => {
  const { company, customer, dispatch, change } = await start();
  await dispatch(customer.id);

  const response = await change(customer, { companyId: company.id, name: "City Care" });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({ name: "City Care", company });
});

test("a party can be moved once its only bill is corrected to another customer", async () => {
  const { deccan, customer, addParty, dispatch, correct, unmatchedRow, change } = await start();
  const other = await addParty("customer", "Ruby Clinic");
  const sent = await dispatch(customer.id, {
    lines: [{ ...unmatchedRow("Argon", 2), filled: 2, empty: 1 }],
  });
  await correct(sent, { customerId: other.id });

  const response = await change(customer, { companyId: deccan.id });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({ company: deccan });
});

test.each([
  ["no such company", "0b8f2c6e-1f4a-4d0b-9c55-999999999999", 404, "There is no such company."],
  ["something that is no id", "not-an-id", 400, "Choose a company."],
  ["nothing", null, 400, "Choose a company."],
])("a move to %s is refused", async (_case, companyId, status, message) => {
  const { customer, change, view } = await start();

  const response = await change(customer, { companyId });

  expect(response.statusCode).toBe(status);
  expect(response.json()).toMatchObject({ message });
  expect(await view(customer)).toEqual(customer);
});

test("a move waits for a bill being saved for the party, and is then refused", async () => {
  const { db, deccan, customer, addParty, dispatch, change, view } = await start();
  const other = await addParty("customer", "Ruby Clinic");
  const bill = await dispatch(other.id);

  // Holds the party as every save of a bill does, and names it only once the move waits.
  const moving = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM parties WHERE id = ${customer.id}::uuid FOR NO KEY UPDATE`;
    const move = change(customer, { companyId: deccan.id }).then((response) => response);
    await expect
      .poll(async () => {
        const [row] = await db.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
        `;
        return row!.waiting;
      })
      .toBe(1);
    await tx.bill.update({ where: { id: bill.id }, data: { toPartyId: customer.id } });
    // In an object, as a promise given back here would be waited for before the commit.
    return { move };
  });

  const response = await moving.move;
  expect(response.json()).toMatchObject({ message: HAS_BILLS });
  expect(response.statusCode).toBe(409);
  expect((await view(customer)).company).toEqual(customer.company);
});

test("a party moved as its new company is deleted leaves neither without the other", async () => {
  const { app, admin, addCompany, addParty, change, view, get, openConnections } = await start();

  for (let round = 1; round <= 5; round += 1) {
    const target = await addCompany(`Zenith Gases ${round}`);
    const party = await addParty("customer", `Customer ${round}`);
    await openConnections();

    const [moved, deleted] = await Promise.all([
      change(party, { companyId: target.id }),
      app.inject({
        method: "DELETE",
        url: `/api/companies/${target.id}`,
        headers: admin.headers,
      }),
    ]);

    expect([
      [200, 409],
      [404, 204],
    ]).toContainEqual([moved.statusCode, deleted.statusCode]);
    const { companies } = (await get("/api/companies")).json<{ companies: { id: string }[] }>();
    expect(companies.map(({ id }) => id)).toContain((await view(party)).company.id);
  }
});

test("a whole name is looked up in one company, and again in the one a party moves to", async () => {
  const { company, deccan, customer, change, get } = await start();
  const named = async (asked: typeof company) => {
    const query = new URLSearchParams({ companyId: asked.id, named: "city hospital" });
    const response = await get(`/api/parties?${query.toString()}`);
    return partyListSchema.parse(response.json()).parties.map(({ id }) => id);
  };

  expect(await named(company)).toEqual([customer.id]);
  expect(await named(deccan)).toEqual([]);

  expect((await change(customer, { companyId: deccan.id })).statusCode).toBe(200);

  expect(await named(company)).toEqual([]);
  expect(await named(deccan)).toEqual([customer.id]);
});
