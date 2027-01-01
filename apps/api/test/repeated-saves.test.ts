import { randomUUID } from "node:crypto";
import { refusalSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

// A save whose answer was lost is sent again, with the same submission id.

/** The agency, with a customer to send cylinders to. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  return { ...agency, customer };
}

test("a dispatch sent again is the bill already saved", async () => {
  const { customer, dispatchFor, postBill, bills, figures } = await start();
  const payload = dispatchFor(customer.id, { submissionId: randomUUID() });

  const first = await postBill(payload);
  const again = await postBill(payload);

  expect([first.statusCode, again.statusCode]).toEqual([201, 201]);
  expect(again.json()).toEqual(first.json());
  expect((await bills()).total).toBe(1);
  expect(await figures("Medical oxygen")).toMatchObject({ customers: 5 });
});

test("a dispatch sent twice at the same moment is saved once", async () => {
  const { customer, dispatchFor, postBill, bills, openConnections } = await start();
  const payload = dispatchFor(customer.id, { submissionId: randomUUID() });
  await openConnections();

  const responses = await Promise.all([postBill(payload), postBill(payload)]);

  expect(responses.map((response) => response.statusCode)).toEqual([201, 201]);
  expect((await bills()).total).toBe(1);
});

test("added cylinders sent twice at the same moment are saved once", async () => {
  const { admin, addCylindersFor, postBill, bills, openConnections } = await start();
  const payload = addCylindersFor({ submissionId: randomUUID() });
  await openConnections();

  const responses = await Promise.all([postBill(payload, admin), postBill(payload, admin)]);

  expect(responses.map((response) => response.statusCode)).toEqual([201, 201]);
  expect((await bills()).total).toBe(1);
});

test("a customer's write-off sent again is the one already saved", async () => {
  const { customer, dispatch, customerWriteOffFor, postCustomerWriteOff, pending } = await start();
  const sent = await dispatch(customer.id);
  const payload = customerWriteOffFor(customer.id, sent, "Medical oxygen", 2, {
    submissionId: randomUUID(),
  });

  const first = await postCustomerWriteOff(payload);
  const again = await postCustomerWriteOff(payload);

  expect([first.statusCode, again.statusCode]).toEqual([201, 201]);
  expect(again.json()).toEqual(first.json());
  expect(await pending(customer.id)).toMatchObject([{ writtenOff: 2, pending: 3 }]);
});

test("one sent again with something changed is refused, naming the bill already saved", async () => {
  const { customer, dispatchFor, postBill, bills } = await start();
  const payload = dispatchFor(customer.id, { number: "88", submissionId: randomUUID() });
  const saved = (await postBill(payload)).json<{ id: string }>();

  const changed = await postBill({ ...payload, notes: "Gate 2" });

  expect(changed.statusCode).toBe(409);
  expect(refusalSchema.parse(changed.json()).blockingBills).toEqual([
    { id: saved.id, number: "88" },
  ]);
  expect((await bills()).total).toBe(1);
});

test("a refused save can be sent again once put right", async () => {
  const { customer, dispatchFor, postBill } = await start();
  const payload = dispatchFor(customer.id, { submissionId: randomUUID() });

  expect((await postBill({ ...payload, date: "2026-10-01" })).statusCode).toBe(409);
  expect((await postBill(payload)).statusCode).toBe(201);
});

test("two bills alike in everything are both saved when entered separately", async () => {
  const { customer, dispatchFor, postBill, bills } = await start();
  const payload = dispatchFor(customer.id);

  await postBill({ ...payload, submissionId: randomUUID() });
  await postBill({ ...payload, submissionId: randomUUID() });

  expect((await bills()).total).toBe(2);
});

test("a write-off of all a customer has, sent twice at the same moment, succeeds both times", async () => {
  const agency = await start();
  const { customer, dispatch, customerWriteOffFor, postCustomerWriteOff, pending } = agency;
  const sent = await dispatch(customer.id);
  const payload = customerWriteOffFor(customer.id, sent, "Medical oxygen", 5, {
    submissionId: randomUUID(),
  });
  await agency.openConnections();

  const [one, other] = await Promise.all([
    postCustomerWriteOff(payload),
    postCustomerWriteOff(payload),
  ]);

  expect([one.statusCode, other.statusCode]).toEqual([201, 201]);
  expect(other.json()).toEqual(one.json());
  expect(await pending(customer.id)).toEqual([]);
});
