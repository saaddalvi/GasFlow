import { dayLedgerSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { START_DATE, startAgency } from "./support/agency";

/** An agency, with a way to read its day ledger. */
async function startLedger(options?: Parameters<typeof startAgency>[0]) {
  const agency = await startAgency(options);

  /** The day ledger staff see for a query such as "date=2026-11-01". */
  async function ledger(query = "") {
    const response = await agency.get(`/api/reports/ledger?${query}`);
    expect(response.statusCode).toBe(200);
    return dayLedgerSchema.parse(response.json());
  }

  /**
   * One gas's Opening, In, Out and Closing counts on a date, or undefined if the
   * ledger has no such column.
   */
  async function counts(date: string, gas = "Medical oxygen") {
    const column = (await ledger(`date=${date}`)).gases.find(
      (candidate) => candidate.gas.name === gas,
    );
    return column && [column.opening, column.in, column.out, column.closing];
  }

  return { ...agency, ledger, counts };
}

test("a dispatch goes out of the shop, from what it opened with", async () => {
  const { shop, addParty, enter, dispatch, counts } = await startLedger();
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [{ gas: "Medical oxygen", quantity: 40 }]);
  await dispatch(customer.id, { date: "2026-11-10" });

  expect(await counts("2026-11-10")).toEqual([40, 0, 5, 35]);
});

test("opening stock is what the shop opens the start date with, and never comes in", async () => {
  const { shop, addParty, enter, dispatch, counts } = await startLedger();
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [{ gas: "Medical oxygen", quantity: 40 }]);

  expect(await counts(START_DATE)).toEqual([40, 0, 0, 40]);

  // A bill on the start date itself still counts as movement.
  await dispatch(customer.id, { date: START_DATE });

  expect(await counts(START_DATE)).toEqual([40, 0, 5, 35]);
  expect(await counts("2026-11-02")).toEqual([35, 0, 0, 35]);
});

test("every bill that brings cylinders to the shop or takes them from it counts as in or out", async () => {
  const agency = await startLedger();
  const { shop, addParty, asLines, enter, dispatch, counts } = agency;
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [
    { gas: "Medical oxygen", quantity: 100 },
    { gas: "Medical oxygen", quantity: 100 },
    { gas: "Medical oxygen", quantity: 10 },
  ]);
  const date = "2026-11-26";
  const lines = (quantity: number) => asLines([{ gas: "Medical oxygen", quantity }]);
  const sent = await dispatch(customer.id, { lines: lines(20) });
  await agency.receive(customer.id, [agency.against(sent, "Medical oxygen", 9)]);
  const added = await agency.postBill(agency.addCylindersFor({ lines: lines(7) }), agency.admin);
  expect(added.statusCode).toBe(201);
  const writtenOff = await agency.postBill(agency.writeOffFor({ lines: lines(4) }), agency.admin);
  expect(writtenOff.statusCode).toBe(201);
  // A second dispatch, so that out adds up across bills.
  await dispatch(customer.id, { lines: lines(2) });

  // In from the return and the added cylinders, out on the two dispatches and the write-off.
  expect(await counts(date)).toEqual([210, 16, 26, 200]);
});

test("writing off a customer's cylinders leaves the shop as it was", async () => {
  const agency = await startLedger();
  const { shop, addParty, enter, dispatch, counts } = agency;
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [{ gas: "Medical oxygen", quantity: 40 }]);
  const sent = await dispatch(customer.id, { date: "2026-11-10" });
  await agency.customerWriteOff(customer.id, sent, "Medical oxygen", 3);

  expect(await counts("2026-11-26")).toEqual([35, 0, 0, 35]);
});

test("cancelled bills are left out, and a back-dated bill counts on its own date", async () => {
  const { shop, addParty, enter, dispatch, cancel, counts } = await startLedger();
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [{ gas: "Medical oxygen", quantity: 40 }]);
  const mistake = await dispatch(customer.id, { date: "2026-11-20" });
  await cancel(mistake);

  expect(await counts("2026-11-20")).toEqual([40, 0, 0, 40]);

  // Entered today, but dated earlier.
  await dispatch(customer.id, { date: "2026-11-10" });

  expect(await counts("2026-11-10")).toEqual([40, 0, 5, 35]);
  expect(await counts("2026-11-20")).toEqual([35, 0, 0, 35]);
  expect(await counts("2026-11-26")).toEqual([35, 0, 0, 35]);
});

test("each day closes as the next one opens, and as the stock report shows the shop", async () => {
  const agency = await startLedger();
  const { shop, addParty, asLines, enter, dispatch, ledger, report } = agency;
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [
    { gas: "Medical oxygen", quantity: 6 },
    { gas: "Argon", quantity: 3 },
  ]);
  await dispatch(customer.id, { date: START_DATE });
  const sent = await dispatch(customer.id, {
    date: "2026-11-02",
    lines: asLines([{ gas: "Argon", quantity: 2 }]),
  });
  // More cylinders go out than the shop has, so a count is below zero.
  await dispatch(customer.id, { date: "2026-11-03" });
  await agency.receive(customer.id, [agency.against(sent, "Argon", 1)], { date: "2026-11-03" });

  let closedWith: unknown;
  for (const date of [START_DATE, "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]) {
    const { gases } = await ledger(`date=${date}`);
    const { rows } = await report(`date=${date}`);
    const shopCounts = (count: "opening" | "closing") =>
      gases
        .filter((column) => column[count] !== 0)
        .map((column) => `${column.gas.name} ${column[count]}`);
    if (closedWith) {
      expect(shopCounts("opening").sort()).toEqual(closedWith);
    }
    closedWith = shopCounts("closing").sort();
    expect(closedWith).toEqual(
      rows
        .filter((row) => row.shop !== 0)
        .map((row) => `${row.gas.name} ${row.shop}`)
        .sort(),
    );
  }
  expect(closedWith).toEqual(["Argon 2", "Medical oxygen -4"]);
});

test("the gases add up into a total", async () => {
  const agency = await startLedger();
  const { shop, addParty, asLines, enter, dispatch, ledger } = agency;
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [
    { gas: "Medical oxygen", quantity: 40 },
    { gas: "Argon", quantity: 7 },
    { gas: "Argon", quantity: 3 },
  ]);
  await dispatch(customer.id, {
    date: "2026-11-10",
    lines: asLines([
      { gas: "Medical oxygen", quantity: 5 },
      { gas: "Argon", quantity: 2 },
    ]),
  });
  await agency.postBill(
    agency.addCylindersFor({
      date: "2026-11-10",
      lines: asLines([
        { gas: "Medical oxygen", quantity: 4 },
        { gas: "Argon", quantity: 1 },
      ]),
    }),
    agency.admin,
  );

  const { total } = await ledger("date=2026-11-10");

  expect(total).toEqual({ opening: 50, in: 5, out: 7, closing: 48 });
});

test("the gases are in their usual order, even on a day with none of any", async () => {
  const { ledger } = await startLedger();

  const { gases, total } = await ledger(`date=${START_DATE}`);

  expect(gases.map((column) => column.gas.name)).toEqual([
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
  ]);
  expect(total).toEqual({ opening: 0, in: 0, out: 0, closing: 0 });
});

test("a retired gas has a column only on days the shop has or moves some", async () => {
  const { app, admin, shop, gas, addParty, asLines, enter, dispatch, counts } = await startLedger();
  const customer = await addParty("customer", "City Hospital");
  await enter(shop.id, [{ gas: "Argon", quantity: 2 }]);
  await dispatch(customer.id, {
    date: "2026-11-10",
    lines: asLines([{ gas: "Argon", quantity: 2 }]),
  });
  for (const name of ["Argon", "Air"]) {
    await app.inject({
      method: "PATCH",
      url: `/api/gases/${gas(name).id}`,
      headers: admin.headers,
      payload: { active: false },
    });
  }

  expect(await counts("2026-11-09", "Argon")).toEqual([2, 0, 0, 2]);
  expect(await counts("2026-11-10", "Argon")).toEqual([2, 0, 2, 0]);
  // Only the customer has any by now.
  expect(await counts("2026-11-11", "Argon")).toBeUndefined();
  expect(await counts("2026-11-09", "Air")).toBeUndefined();
});

test("a date before the start date shows nothing", async () => {
  const { shop, enter, ledger } = await startLedger();
  await enter(shop.id, [{ gas: "Argon", quantity: 2 }]);

  expect(await ledger("date=2026-10-31")).toEqual({
    date: "2026-10-31",
    startDate: START_DATE,
    gases: [],
    total: { opening: 0, in: 0, out: 0, closing: 0 },
  });
});

test("there is nothing to show until the start date is set", async () => {
  const { ledger } = await startLedger({ startDate: null });

  expect(await ledger()).toEqual({
    date: "2026-11-26",
    startDate: null,
    gases: [],
    total: { opening: 0, in: 0, out: 0, closing: 0 },
  });
});

test.each(["", "date="])("asked for '%s', the ledger is of today in India", async (query) => {
  const { clock, ledger } = await startLedger();
  clock.set("2026-11-26T19:00:00.000Z"); // half past midnight on 27 November in India

  expect(await ledger(query)).toMatchObject({ date: "2026-11-27", startDate: START_DATE });
});

test.each(["date=yesterday", "date=2026-02-30", "date=2026-11-01&date=2026-11-02"])(
  "a ledger for %s is refused",
  async (query) => {
    const { get } = await startLedger();

    const response = await get(`/api/reports/ledger?${query}`);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: "Choose a date." });
  },
);
