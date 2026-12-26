import {
  balanceRegisterSchema,
  dashboardSchema,
  dayLedgerSchema,
  pendingReturnListSchema,
} from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

// The tests' clock stands at noon on 26 November 2026 in India, and the records
// begin on 1 November.

/** The agency with a second company, a customer in each, and either's dashboard. */
async function start(options?: Parameters<typeof startAgency>[0]) {
  const agency = await startAgency(options);
  const deccan = await agency.addCompany("Deccan Gases");
  const hospital = await agency.addParty("customer", "City Hospital");
  const clinic = await agency.addParty("customer", "Apex Clinic", deccan);

  /** The dashboard, in the first company or in the one given. */
  async function dashboard({ id } = agency.company) {
    const response = await agency.get(`/api/dashboard?companyId=${id}`);
    expect(response.statusCode).toBe(200);
    return dashboardSchema.parse(response.json());
  }

  /** So many cylinders of the named gas on one line. */
  const some = (gas: string, quantity: number) => agency.asLines([{ gas, quantity }]);

  return { ...agency, deccan, hospital, clinic, dashboard, some };
}

test("each company's stock report splits the one total between the shop, its customers and others", async () => {
  const { company, deccan, shop, hospital, clinic, asLines, enter, dispatch, figures } =
    await start();
  await enter(shop.id, [{ gas: "Argon", quantity: 100 }]);
  await dispatch(hospital.id, { lines: asLines([{ gas: "Argon", quantity: 40 }]) });
  await dispatch(clinic.id, { lines: asLines([{ gas: "Argon", quantity: 30 }]) });

  expect(await figures("Argon", "", company)).toEqual({
    shop: 30,
    customers: 40,
    otherCompanies: 30,
    total: 100,
  });
  expect(await figures("Argon", "", deccan)).toEqual({
    shop: 30,
    customers: 30,
    otherCompanies: 40,
    total: 100,
  });
});

test("every other company's customers are one number, as of the date asked for", async () => {
  const { deccan, hospital, clinic, addCompany, addParty, enter, dispatch, figures } =
    await start();
  const third = await addCompany("Everest Gases");
  const works = await addParty("customer", "Steel Works", third);
  await enter(hospital.id, [{ gas: "Medical oxygen", quantity: 1 }]);
  await enter(clinic.id, [{ gas: "Medical oxygen", quantity: 2 }]);
  await dispatch(works.id, { date: "2026-11-20" });

  // The shop never had the 5 it sent.
  expect(await figures("Medical oxygen", "date=2026-11-19")).toEqual({
    shop: 0,
    customers: 1,
    otherCompanies: 2,
    total: 3,
  });
  expect(await figures("Medical oxygen", "date=2026-11-20")).toEqual({
    shop: -5,
    customers: 1,
    otherCompanies: 7,
    total: 3,
  });
  expect(await figures("Medical oxygen", "", deccan)).toMatchObject({
    customers: 2,
    otherCompanies: 6,
  });
});

test("a retired gas is still listed while only another company's customers hold it", async () => {
  const { app, admin, gas, clinic, enter, figures } = await start();
  await enter(clinic.id, [{ gas: "Argon", quantity: 2 }]);
  for (const name of ["Argon", "Air"]) {
    const response = await app.inject({
      method: "PATCH",
      url: `/api/gases/${gas(name).id}`,
      headers: admin.headers,
      payload: { active: false },
    });
    expect(response.statusCode).toBe(200);
  }

  expect(await figures("Argon")).toEqual({ shop: 0, customers: 0, otherCompanies: 2, total: 2 });
  expect(await figures("Air")).toBeUndefined();
});

test("the dashboard's cylinders are each company's stock report added up", async () => {
  const { company, deccan, shop, hospital, clinic, enter, dispatch, some, dashboard, report } =
    await start();
  await enter(shop.id, [
    { gas: "Argon", quantity: 100 },
    { gas: "Nitrogen", quantity: 10 },
  ]);
  await dispatch(hospital.id, { lines: some("Argon", 40) });
  await dispatch(clinic.id, { lines: some("Argon", 30) });
  await dispatch(clinic.id, { lines: some("Nitrogen", 1) });

  for (const [asked, held, otherCompanies] of [
    [company, 40, 31],
    [deccan, 31, 40],
  ] as const) {
    const { cylinders } = await dashboard(asked);
    expect(cylinders).toMatchObject({
      total: 110,
      shop: 39,
      customers: { held, parties: 1 },
      otherCompanies,
    });
    expect(cylinders.gases).toEqual((await report("", asked)).rows);
  }
});

test("dispatched, received and what they are compared with are only the asked company's", async () => {
  const agency = await start({ startDate: "2026-09-01" });
  const { company, deccan, hospital, clinic, addParty, dispatch, receive, unmatchedRow } = agency;
  const { some, held, dashboard } = agency;
  const labs = await addParty("customer", "Zed Labs");
  /** Sends the same bills to a customer of each company, in different numbers. */
  const sendBoth = async (date: string, own: number, other: number) => {
    await dispatch(hospital.id, { date, lines: some("Argon", own) });
    await dispatch(clinic.id, { date, lines: some("Argon", other) });
  };
  await sendBoth("2026-10-10", 1, 100);
  await sendBoth("2026-11-19", 2, 200);
  await sendBoth("2026-11-26", 4, 400);
  await dispatch(labs.id, { lines: some("Argon", 8) });
  await receive(hospital.id, [], { unmatched: [unmatchedRow("Argon", 3)] });
  await receive(clinic.id, [], { unmatched: [unmatchedRow("Argon", 30)] });

  const own = await dashboard(company);
  expect(own.dispatched).toMatchObject({
    quantity: 12,
    gases: [held("Argon", 12)],
    customers: 2,
    lastWeek: { quantity: 2 },
    thisMonth: { quantity: 14 },
    lastMonth: { quantity: 1 },
  });
  expect(own.dispatched.days.map((day) => day.quantity)).toEqual([0, 0, 0, 0, 0, 0, 12]);
  expect(own.received).toEqual({ quantity: 3, gases: [held("Argon", 3)] });
  expect(own.netOut).toBe(9);

  const other = await dashboard(deccan);
  expect(other.dispatched).toMatchObject({
    quantity: 400,
    gases: [held("Argon", 400)],
    customers: 1,
    lastWeek: { quantity: 200 },
    thisMonth: { quantity: 600 },
    lastMonth: { quantity: 100 },
  });
  expect(other.dispatched.days.map((day) => day.quantity)).toEqual([0, 0, 0, 0, 0, 0, 400]);
  expect(other.received).toEqual({ quantity: 30, gases: [held("Argon", 30)] });
  expect(other.netOut).toBe(370);
});

test("the dashboard's pending returns are only the asked company's, as its list has them", async () => {
  const agency = await start({ startDate: "2026-09-01" });
  const { company, deccan, hospital, clinic, dispatch, some, dashboard, get } = agency;
  // Overdue, which today's are not.
  await dispatch(hospital.id, { date: "2026-10-01", lines: some("Argon", 2) });
  await dispatch(clinic.id, { date: "2026-10-01", lines: some("Argon", 20) });
  await dispatch(hospital.id, { lines: some("Argon", 3) });
  await dispatch(clinic.id, { lines: some("Argon", 30) });

  for (const [asked, quantity, overdue] of [
    [company, 5, 2],
    [deccan, 50, 20],
  ] as const) {
    expect((await dashboard(asked)).pendingReturns).toEqual({ quantity, customers: 1, overdue });
    const { rows } = pendingReturnListSchema.parse(
      (await get(`/api/reports/pending-returns?companyId=${asked.id}`)).json(),
    );
    expect(rows.reduce((sum, row) => sum + row.pending, 0)).toBe(quantity);
  }
});

test("counts below zero are the asked company's parties, but the whole shop's gases", async () => {
  const agency = await start();
  const { company, deccan, hospital, clinic, dispatch, receive, unmatchedRow, some } = agency;
  const { dashboard, get } = agency;
  // Each company sends one gas that the shop has none of.
  await dispatch(hospital.id, { lines: some("Argon", 1) });
  await dispatch(clinic.id, { lines: some("Nitrogen", 1) });
  // Only the second company's customer gives back what it never had.
  await receive(clinic.id, [], {
    unmatched: [unmatchedRow("Hydrogen", 1), unmatchedRow("Ammonia", 1)],
  });

  expect((await dashboard(company)).belowZero).toEqual({ shop: 2, parties: 0 });
  expect((await dashboard(deccan)).belowZero).toEqual({ shop: 2, parties: 2 });
  for (const [asked, listed] of [
    [company, []],
    [deccan, ["Apex Clinic"]],
  ] as const) {
    const response = await get(`/api/reports/party-balance?companyId=${asked.id}&show=below_zero`);
    const { parties } = balanceRegisterSchema.parse(response.json());
    expect(parties.map((party) => party.name)).toEqual(listed);
  }
});

test("bills entered are the asked company's and the shop's, as the list it links to has them", async () => {
  const agency = await start();
  const { clock, company, deccan, hospital, clinic, shop, enter, dispatch, asDispatchLines } =
    agency;
  const { bills, dashboard } = agency;
  // A shop bill, which every company lists.
  clock.set("2026-11-26T04:00:00.000Z");
  await enter(shop.id, [{ gas: "Argon", quantity: 9 }]);
  clock.set("2026-11-26T05:00:00.000Z");
  const lines = asDispatchLines([{ gas: "Argon", filled: 2, empty: 1 }]);
  await dispatch(hospital.id, { lines });
  clock.set("2026-11-26T06:00:00.000Z");
  await dispatch(clinic.id, { lines });
  await dispatch(clinic.id);

  for (const [asked, count, lastEnteredAt] of [
    [company, 2, "2026-11-26T05:00:00.000Z"],
    [deccan, 3, "2026-11-26T06:00:00.000Z"],
  ] as const) {
    const { date, billsEntered } = await dashboard(asked);
    expect(billsEntered).toEqual({ count, lastEnteredAt });
    expect((await bills(`enteredOn=${date}&status=posted`, asked)).total).toBe(count);
  }
});

test("the day ledger covers every company's bills, whichever company is named", async () => {
  const { company, deccan, shop, hospital, clinic, enter, dispatch, some, get } = await start();
  await enter(shop.id, [{ gas: "Argon", quantity: 100 }]);
  await dispatch(hospital.id, { lines: some("Argon", 40) });
  await dispatch(clinic.id, { lines: some("Argon", 30) });

  for (const query of ["", `companyId=${company.id}`, `companyId=${deccan.id}`]) {
    const response = await get(`/api/reports/ledger?${query}`);
    expect(response.statusCode).toBe(200);
    expect(dayLedgerSchema.parse(response.json()).total).toEqual({
      opening: 100,
      in: 0,
      out: 70,
      closing: 30,
    });
  }
});
