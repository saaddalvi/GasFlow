import { billSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency, with a customer. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  return { ...agency, customer };
}

test("a challan number already on a posted dispatch saves with no confirmation", async () => {
  const { customer, addParty, dispatch, dispatchFor, postBill, bills } = await start();
  const ravi = await addParty("customer", "Ravi Traders");
  await dispatch(customer.id, { number: "1234", date: "2026-11-12" });

  const repeat = await postBill(dispatchFor(ravi.id, { number: " 1234 " }));

  expect(repeat.statusCode).toBe(201);
  expect(await bills()).toMatchObject({ total: 2 });
});

test("a request that still sends the old confirmation flag succeeds", async () => {
  const { customer, addParty, dispatch, dispatchFor, postBill } = await start();
  const ravi = await addParty("customer", "Ravi Traders");
  await dispatch(customer.id, { number: "1234" });

  const repeat = await postBill({
    ...dispatchFor(ravi.id, { number: "1234" }),
    repeatConfirmed: true,
  });
  const free = await postBill({ ...dispatchFor(ravi.id, { number: "5" }), repeatConfirmed: false });

  expect(repeat.statusCode).toBe(201);
  expect(free.statusCode).toBe(201);
});

test("a number repeats across customers and years", async () => {
  const { clock, customer, addParty, dispatch, dispatchFor, postBill } = await start();
  const clinic = await addParty("customer", "Apollo Clinic");
  await dispatch(customer.id, { number: "88" });
  clock.set("2031-04-02T06:30:00.000Z");

  const response = await postBill(dispatchFor(clinic.id, { number: "88", date: "2031-04-02" }));

  expect(response.statusCode).toBe(201);
});

test("numbers that differ only in capitals save as two bills", async () => {
  const { customer, dispatch, dispatchFor, postBill, bills } = await start();
  await dispatch(customer.id, { number: "A-17" });

  const response = await postBill(dispatchFor(customer.id, { number: "a-17" }));

  expect(response.statusCode).toBe(201);
  expect(await bills()).toMatchObject({ total: 2 });
});

test("a cancelled bill's challan number needs no confirmation", async () => {
  const { customer, dispatch, cancel } = await start();
  const first = await dispatch(customer.id, { number: "1234" });
  await cancel(first);

  const again = await dispatch(customer.id, { number: "1234" });

  expect(again).toMatchObject({ number: "1234" });
});

test("a number typed on the paper may look like one the app issues", async () => {
  const { shop, customer, enter, dispatch } = await start();
  const opening = await enter(shop.id, [{ gas: "Argon", quantity: 1 }]);

  const bill = await dispatch(customer.id, { number: opening.number });

  expect(bill.number).toBe(opening.number);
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
