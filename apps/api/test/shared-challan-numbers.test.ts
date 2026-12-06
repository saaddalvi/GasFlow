import { pendingReturnListSchema, stockCardSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/**
 * The agency, with challan 1234 on two dispatches, to City Hospital on 12 November
 * and to Ravi Traders on 20 November, and challan 88 on one.
 */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  const ravi = await agency.addParty("customer", "Ravi Traders");
  const first = await agency.dispatch(customer.id, { number: "1234", date: "2026-11-12" });
  const second = await agency.dispatch(ravi.id, {
    number: "1234",
    date: "2026-11-20",
    repeatConfirmed: true,
  });
  const single = await agency.dispatch(customer.id, { number: "88", date: "2026-11-15" });

  /** Whether the bill list reads each bill's number as shared, by challan number. */
  async function sharedInList(query = "") {
    const { bills } = await agency.bills(query);
    return bills.map(({ id, number, date, numberShared }) => ({ id, number, date, numberShared }));
  }

  return { ...agency, customer, ravi, first, second, single, sharedInList };
}

test("two bills sharing a number each read as shared in the bill list, and one with a unique number does not", async () => {
  const { first, second, single, sharedInList } = await start();

  expect(await sharedInList()).toEqual([
    { id: second.id, number: "1234", date: "2026-11-20", numberShared: true },
    { id: single.id, number: "88", date: "2026-11-15", numberShared: false },
    { id: first.id, number: "1234", date: "2026-11-12", numberShared: true },
  ]);
});

test("searching by challan number finds every bill that has it", async () => {
  const { first, second, sharedInList } = await start();

  const found = await sharedInList("number=1234");

  expect(found.map(({ id }) => id).sort()).toEqual([first.id, second.id].sort());
});

test("a bill's own page says whether its number is shared", async () => {
  const { first, single, viewBill } = await start();

  expect(await viewBill(first.id)).toMatchObject({ numberShared: true });
  expect(await viewBill(single.id)).toMatchObject({ numberShared: false });
});

test("cancelling one of two bills that share a number makes the other read as unshared", async () => {
  const { first, second, cancel, viewBill, sharedInList } = await start();

  await cancel(second);

  expect(await viewBill(first.id)).toMatchObject({ numberShared: false });
  expect((await sharedInList("number=1234")).find(({ id }) => id === first.id)).toMatchObject({
    numberShared: false,
  });
});

test("the pending lists tell the two challans apart", async () => {
  const { customer, ravi, get, pending } = await start();

  expect(await pending(customer.id)).toMatchObject([
    { bill: { number: "1234", date: "2026-11-12", numberShared: true } },
    { bill: { number: "88", numberShared: false } },
  ]);
  expect(await pending(ravi.id)).toMatchObject([
    { bill: { number: "1234", date: "2026-11-20", numberShared: true } },
  ]);

  const response = await get("/api/reports/pending-returns");
  const rows = pendingReturnListSchema.parse(response.json()).rows;
  expect(rows.map(({ bill }) => [bill.number, bill.date, bill.numberShared]).sort()).toEqual([
    ["1234", "2026-11-12", true],
    ["1234", "2026-11-20", true],
    ["88", "2026-11-15", false],
  ]);
});

test("a return written on one of two same-numbered challans names that dispatch with its date", async () => {
  const { ravi, second, viewBill, unmatchedList, dispatch, gas } = await start();
  const oxygen = gas("Medical oxygen");
  const taken = await dispatch(ravi.id, {
    number: "1234",
    date: "2026-11-26",
    repeatConfirmed: true,
    lines: [{ gasId: oxygen.id, filled: 0, empty: 9 }],
  });

  const { entries } = (await viewBill(second.id)).returns!;
  expect(entries).toMatchObject([
    {
      challan: { id: taken.id, number: "1234", date: "2026-11-26", numberShared: true },
      quantity: 5,
    },
  ]);
  expect((await viewBill(taken.empties!.returnId)).challan).toMatchObject({
    id: taken.id,
    date: "2026-11-26",
    numberShared: true,
  });
  expect((await unmatchedList()).rows).toMatchObject([
    { return: { challan: { id: taken.id, date: "2026-11-26", numberShared: true } } },
  ]);
});

test("the stock card names a return's challan with its date when the number is shared", async () => {
  const { customer, first, dispatch, gas, get } = await start();
  const taken = await dispatch(customer.id, {
    number: "1234",
    date: "2026-11-26",
    repeatConfirmed: true,
    lines: [{ gasId: gas("Medical oxygen").id, filled: 0, empty: 2 }],
  });

  const response = await get(
    `/api/reports/holdings?partyId=${customer.id}&from=2026-11-01&to=2026-11-30`,
  );
  const bills = stockCardSchema.parse(response.json()).months.flatMap((month) => month.bills);

  expect(bills.find(({ id }) => id === first.id)).toMatchObject({ numberShared: true });
  expect(bills.find(({ challan }) => challan?.id === taken.id)).toMatchObject({
    challan: { date: "2026-11-26", numberShared: true },
  });
});
