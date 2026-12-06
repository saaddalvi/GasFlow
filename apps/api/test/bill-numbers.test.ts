import { billNumberUseSchema, billSchema, refusalSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency, with a customer and a way to ask whether a number is taken. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");

  /** What the form is told while a number is typed. */
  async function use(number: string, exceptBillId?: string) {
    const query = new URLSearchParams({ number, ...(exceptBillId ? { exceptBillId } : {}) });
    const response = await agency.get(`/api/bills/number-use?${query.toString()}`);
    expect(response.statusCode).toBe(200);
    return billNumberUseSchema.parse(response.json()).usedBy;
  }

  /** The earlier bills that a refused save names. */
  function earlierBills(response: { statusCode: number; json: () => unknown }) {
    expect(response.statusCode).toBe(409);
    return refusalSchema.parse(response.json()).earlierBills;
  }

  return { ...agency, customer, use, earlierBills };
}

test("a challan number already on a posted dispatch is refused until the repeat is confirmed", async () => {
  const { customer, addParty, dispatch, dispatchFor, postBill, bills, earlierBills } =
    await start();
  const ravi = await addParty("customer", "Ravi Traders");
  const first = await dispatch(customer.id, { number: "1234", date: "2026-11-12" });

  const refused = await postBill(dispatchFor(ravi.id, { number: " 1234 " }));

  expect(earlierBills(refused)).toEqual([
    { id: first.id, date: "2026-11-12", customer: { id: customer.id, name: "City Hospital" } },
  ]);
  expect(refused.json()).toMatchObject({
    message: "Challan number 1234 is already on another bill. Confirm the repeat to save.",
  });
  expect(await bills()).toMatchObject({ total: 1 });

  const confirmed = await postBill(dispatchFor(ravi.id, { number: "1234", repeatConfirmed: true }));

  expect(confirmed.statusCode).toBe(201);
  expect(await bills()).toMatchObject({ total: 2 });
});

test("the refusal lists every earlier bill with the number, oldest first", async () => {
  const { customer, addParty, dispatch, dispatchFor, postBill, earlierBills } = await start();
  const clinic = await addParty("customer", "Apollo Clinic");
  const first = await dispatch(customer.id, { number: "88", date: "2026-11-02" });
  const second = await dispatch(clinic.id, {
    number: "88",
    date: "2026-11-20",
    repeatConfirmed: true,
  });

  const refused = await postBill(dispatchFor(customer.id, { number: "88", date: "2026-11-25" }));

  expect(earlierBills(refused)).toEqual([
    { id: first.id, date: "2026-11-02", customer: { id: customer.id, name: "City Hospital" } },
    { id: second.id, date: "2026-11-20", customer: { id: clinic.id, name: "Apollo Clinic" } },
  ]);
});

test("confirming a number that is free saves normally", async () => {
  const { customer, dispatch } = await start();

  const bill = await dispatch(customer.id, { number: "7", repeatConfirmed: true });

  expect(bill.number).toBe("7");
});

test("a number is taken for every customer, in any year", async () => {
  const { clock, customer, addParty, dispatch, dispatchFor, postBill, earlierBills } =
    await start();
  const clinic = await addParty("customer", "Apollo Clinic");
  await dispatch(customer.id, { number: "88" });
  clock.set("2031-04-02T06:30:00.000Z");

  const response = await postBill(dispatchFor(clinic.id, { number: "88", date: "2031-04-02" }));

  expect(earlierBills(response)).toHaveLength(1);
});

test("a cancelled bill's challan number needs no confirmation", async () => {
  const { customer, dispatch, cancel } = await start();
  const first = await dispatch(customer.id, { number: "1234" });
  await cancel(first);

  const again = await dispatch(customer.id, { number: "1234" });

  expect(again).toMatchObject({ number: "1234" });
});

test("numbers that differ only in capitals are the same number", async () => {
  const { customer, dispatch, dispatchFor, postBill, use, earlierBills } = await start();
  const first = await dispatch(customer.id, { number: "A-17" });

  const response = await postBill(dispatchFor(customer.id, { number: "a-17" }));

  expect(earlierBills(response)).toMatchObject([{ id: first.id }]);
  expect(await use("a-17")).toMatchObject([{ id: first.id }]);
});

test("a number typed on the paper may look like one the app issues", async () => {
  const { shop, customer, enter, dispatch } = await start();
  const opening = await enter(shop.id, [{ gas: "Argon", quantity: 1 }]);

  const bill = await dispatch(customer.id, { number: opening.number });

  expect(bill.number).toBe(opening.number);
});

test("the form is told which bills use a number", async () => {
  const { customer, addParty, dispatch, use } = await start();
  const clinic = await addParty("customer", "Apollo Clinic");
  const first = await dispatch(customer.id, { number: "1234", date: "2026-11-12" });
  const second = await dispatch(clinic.id, {
    number: "1234",
    date: "2026-11-15",
    repeatConfirmed: true,
  });

  expect(await use(" 1234 ")).toEqual([
    { id: first.id, date: "2026-11-12", customer: { id: customer.id, name: "City Hospital" } },
    { id: second.id, date: "2026-11-15", customer: { id: clinic.id, name: "Apollo Clinic" } },
  ]);
  expect(await use("1234", first.id)).toMatchObject([{ id: second.id }]);
});

test.each([
  ["a number no bill has", "1235"],
  ["part of a number", "123"],
])("the form is told that %s is free", async (_case, number) => {
  const { customer, dispatch, use } = await start();
  await dispatch(customer.id, { number: "1234" });

  expect(await use(number)).toEqual([]);
});

test.each(["%", "_", "12__"])("%s is a number like any other", async (number) => {
  const { customer, dispatch, use } = await start();
  await dispatch(customer.id, { number: "1234" });

  expect(await use(number)).toEqual([]);
});

test.each([
  ["", "Enter the challan number."],
  ["number=", "Enter the challan number."],
])("asking about %s is refused", async (query, message) => {
  const { get } = await start();

  const response = await get(`/api/bills/number-use?${query}`);

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ message });
});

test("an add cylinders or write-off number does not trigger the refusal", async () => {
  const { admin, customer, addCylindersFor, writeOffFor, postBill, dispatch } = await start();
  const added = billSchema.parse((await postBill(addCylindersFor(), admin)).json());
  const writtenOff = billSchema.parse((await postBill(writeOffFor(), admin)).json());

  for (const { number } of [added, writtenOff]) {
    const bill = await dispatch(customer.id, { number });

    expect(bill.number).toBe(number);
  }
});

test("a return written on one of two same-numbered challans counts against that dispatch only", async () => {
  const { customer, dispatch, asDispatchLines, viewBill, pending, cancel } = await start();
  const oxygen = (filled: number, empty: number) =>
    asDispatchLines([{ gas: "Medical oxygen", filled, empty }]);
  const first = await dispatch(customer.id, { number: "9", lines: oxygen(5, 0) });
  const second = await dispatch(customer.id, {
    number: "9",
    repeatConfirmed: true,
    lines: oxygen(5, 3),
  });

  // The empties came back on the second challan, and clear the oldest cylinders pending.
  expect(second.empties).toMatchObject({ quantity: 3 });
  expect((await viewBill(first.id)).empties).toBeNull();
  // Bills saved at one moment may list in either order, so they are found by id.
  const rows = await pending(customer.id);
  expect(rows.find((row) => row.bill.id === first.id)).toMatchObject({ returned: 3, pending: 2 });
  expect(rows.find((row) => row.bill.id === second.id)).toMatchObject({ returned: 0, pending: 5 });

  // Cancelling the second takes back its own empties, and leaves the first as it was.
  await cancel(second);
  expect(await pending(customer.id)).toMatchObject([
    { bill: { id: first.id }, sent: 5, returned: 0, pending: 5 },
  ]);
});

test("the route that checked a refiller's slip number is gone", async () => {
  const { get } = await start();

  const response = await get(
    "/api/bills/refiller-slip-number-use?refillerId=0b8f2c6e-1f4a-4d0b-9c55-999999999999&number=1",
  );

  expect(response.statusCode).toBe(404);
});
