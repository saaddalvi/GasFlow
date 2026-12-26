import { expect, test } from "vitest";
import { START_DATE, startAgency, type Line } from "./support/agency";

const NONE = {
  shop: 0,
  customers: 0,
  otherCompanies: 0,
  total: 0,
};

test("the report shows each gas at the shop as one count, with customers and in total", async () => {
  const { shop, addParty, enter, figures } = await startAgency();
  const hospital = await addParty("customer", "City Hospital");
  const clinic = await addParty("customer", "Apollo Clinic");
  await enter(shop.id, [
    { gas: "Medical oxygen", quantity: 40 },
    { gas: "Medical oxygen", quantity: 12 },
    { gas: "Medical oxygen", quantity: 3 },
    // The same gas on another line.
    { gas: "Medical oxygen", quantity: 2 },
    { gas: "Argon", quantity: 6 },
  ]);
  await enter(hospital.id, [{ gas: "Medical oxygen", quantity: 10 }]);
  await enter(clinic.id, [
    { gas: "Medical oxygen", quantity: 4 },
    { gas: "Argon", quantity: 1 },
  ]);

  expect(await figures("Medical oxygen")).toEqual({
    shop: 57,
    customers: 14,
    otherCompanies: 0,
    total: 71,
  });
  expect(await figures("Argon")).toEqual({
    shop: 6,
    customers: 1,
    otherCompanies: 0,
    total: 7,
  });
  expect(await figures("Nitrogen")).toEqual(NONE);
});

test("what a customer holds adds up across lines", async () => {
  const { addParty, enter, figures } = await startAgency();
  const customer = await addParty("customer", "City Hospital");
  const mixed: Line[] = [
    { gas: "Nitrogen", quantity: 5 },
    { gas: "Nitrogen", quantity: 2 },
    { gas: "Nitrogen", quantity: 1 },
  ];
  await enter(customer.id, mixed);

  expect(await figures("Nitrogen")).toEqual({ ...NONE, customers: 8, total: 8 });
});

test("the report lists the gases in their usual order", async () => {
  const { app, admin, report } = await startAgency();
  await app.inject({
    method: "POST",
    url: "/api/gases",
    headers: admin.headers,
    payload: { name: "Helium" },
  });

  const names = (await report()).rows.map((row) => row.gas.name);

  expect(names).toEqual([
    "Medical oxygen",
    "Industrial oxygen",
    "Carbon dioxide",
    "Ammonia",
    "Nitrogen",
    "Argon",
    "DA (dissolved acetylene)",
    "Air",
    "Hydrogen",
    "Nitrous oxide",
    "Helium",
  ]);
});

test("a retired gas is listed only while there are cylinders of it", async () => {
  const { app, admin, shop, gas, enter, figures } = await startAgency();
  await enter(shop.id, [{ gas: "Argon", quantity: 2 }]);
  for (const name of ["Argon", "Air"]) {
    await app.inject({
      method: "PATCH",
      url: `/api/gases/${gas(name).id}`,
      headers: admin.headers,
      payload: { active: false },
    });
  }

  expect(await figures("Argon")).toMatchObject({ total: 2 });
  expect(await figures("Air")).toBeUndefined();
});

test.each([START_DATE, "2026-11-15", "2027-01-31"])(
  "opening stock counts on %s, from the start date on",
  async (date) => {
    const { shop, enter, report, figures } = await startAgency();
    await enter(shop.id, [{ gas: "Argon", quantity: 2 }]);

    expect((await report(`date=${date}`)).date).toBe(date);
    expect(await figures("Argon", `date=${date}`)).toMatchObject({ total: 2 });
  },
);

test("a date before the start date shows nothing", async () => {
  const { shop, enter, report } = await startAgency();
  await enter(shop.id, [{ gas: "Argon", quantity: 2 }]);

  expect(await report("date=2026-10-31")).toEqual({
    date: "2026-10-31",
    startDate: START_DATE,
    rows: [],
  });
});

test("there is nothing to show until the start date is set", async () => {
  const { report } = await startAgency({ startDate: null });

  expect(await report()).toEqual({ date: "2026-11-26", startDate: null, rows: [] });
});

test.each(["", "date="])("asked for '%s', the report is of today in India", async (query) => {
  const { clock, report } = await startAgency();
  clock.set("2026-11-26T19:00:00.000Z"); // half past midnight on 27 November in India

  expect(await report(query)).toMatchObject({ date: "2026-11-27", startDate: START_DATE });
});

test.each(["date=yesterday", "date=2026-02-30", "date=2026-11-01&date=2026-11-02"])(
  "a report for %s is refused",
  async (query) => {
    const { company, get } = await startAgency();

    const response = await get(`/api/reports/stock?companyId=${company.id}&${query}`);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: "Choose a date." });
  },
);
