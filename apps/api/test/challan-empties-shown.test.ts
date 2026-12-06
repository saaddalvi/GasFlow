import {
  dashboardSchema,
  partyReportSchema,
  pendingReturnListSchema,
  stockCardSchema,
} from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

// The tests' clock stands at noon on 26 November 2026 in India, and the records
// begin on 1 November.

/** The agency, with a customer, and the means to read what shows empties on a challan. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  const { get } = agency;

  const challan = (lines: Parameters<typeof agency.asDispatchLines>[0], change: object = {}) =>
    agency.dispatch(customer.id, { lines: agency.asDispatchLines(lines), ...change });
  const oxygen = (filled: number, empty: number) => [{ gas: "Medical oxygen", filled, empty }];

  async function body<Schema extends { parse(data: unknown): unknown }>(
    url: string,
    schema: Schema,
  ) {
    const response = await get(url);
    expect(response.statusCode).toBe(200);
    return schema.parse(response.json()) as ReturnType<Schema["parse"]>;
  }

  const card = (query = "") =>
    body(`/api/reports/holdings?partyId=${customer.id}&${query}`, stockCardSchema);

  return { ...agency, customer, challan, oxygen, body, card };
}

test("an earlier bill's page lists a challan's empties against it, labelled by the challan", async () => {
  const { challan, oxygen, viewBill } = await start();
  const first = await challan(oxygen(6, 0), { date: "2026-11-02", number: "10" });
  const saved = await challan(oxygen(2, 4), { date: "2026-11-10", number: "11" });

  const { entries } = (await viewBill(first.id)).returns!;

  expect(entries).toMatchObject([
    {
      id: saved.empties!.returnId,
      type: "return_from_customer",
      date: "2026-11-10",
      quantity: 4,
      challan: { id: saved.id, number: "11" },
    },
  ]);
});

test("a return from before challans took empties back is not on a challan", async () => {
  const {
    customer,
    dispatch,
    receiveBeforeChallans,
    against,
    viewBill,
    unmatchedRow,
    unmatchedList,
  } = await start();
  const sent = await dispatch(customer.id, { date: "2026-11-02" });
  await receiveBeforeChallans(customer.id, [against(sent, "Medical oxygen", 3)], {
    slipNumber: "S-1",
  });
  await receiveBeforeChallans(customer.id, [], { unmatched: [unmatchedRow("Argon", 2)] });

  const { entries } = (await viewBill(sent.id)).returns!;

  expect(entries).toMatchObject([
    { number: expect.stringMatching(/^RET/) as string, challan: null },
  ]);
  expect((await viewBill(entries[0]!.id)).challan).toBeNull();
  expect((await unmatchedList()).rows).toMatchObject([{ return: { challan: null } }]);
});

test("a challan's return names its challan when it is read, and so does an unmatched row", async () => {
  const { challan, oxygen, viewBill, unmatchedList } = await start();
  const saved = await challan(oxygen(0, 5), { number: "21" });

  expect((await viewBill(saved.empties!.returnId)).challan).toEqual({
    id: saved.id,
    number: "21",
    date: "2026-11-26",
    numberShared: false,
  });
  expect((await unmatchedList()).rows).toMatchObject([
    { return: { id: saved.empties!.returnId, challan: { id: saved.id, number: "21" } } },
  ]);
  expect((await viewBill(saved.id)).challan).toBeNull();
});

test("the bill list shows a challan's filled and empties and not its return as another row", async () => {
  const { challan, oxygen, bills } = await start();
  const plain = await challan(oxygen(3, 0), { date: "2026-11-02" });
  const both = await challan(oxygen(10, 4), { date: "2026-11-03" });
  const onlyEmpties = await challan(oxygen(0, 2), { date: "2026-11-04" });

  const { bills: listed, total } = await bills();

  expect(total).toBe(3);
  expect(listed.map((bill) => bill.id)).toEqual([onlyEmpties.id, both.id, plain.id]);
  expect(
    listed.map((bill) => [bill.emptiesReturned, bill.lines.map((line) => line.quantity)]),
  ).toEqual([
    [2, []],
    [4, [10]],
    [0, [3]],
  ]);
  expect((await bills("type=return_from_customer")).total).toBe(0);
});

test("an old return stays in the list, and only a dispatch bill reports empties returned", async () => {
  const { customer, dispatch, receiveBeforeChallans, against, bills } = await start();
  const sent = await dispatch(customer.id, { date: "2026-11-02" });
  const returned = await receiveBeforeChallans(customer.id, [against(sent, "Medical oxygen", 3)]);

  const { bills: listed } = await bills();

  expect(listed.find((bill) => bill.id === returned.id)).toMatchObject({
    type: "return_from_customer",
    emptiesReturned: null,
  });
  expect(listed.find((bill) => bill.id === sent.id)).toMatchObject({ emptiesReturned: 0 });
});

test("the stock card shows a challan's empties as a return, with the bills they cleared", async () => {
  const { challan, oxygen, card, customer } = await start();
  const first = await challan(oxygen(6, 0), { date: "2026-11-02", number: "10" });
  const saved = await challan(oxygen(2, 8), { date: "2026-11-10", number: "11" });

  const { months, closing } = await card("from=2026-11-01");

  const bills = months.flatMap((month) => month.bills);
  expect(bills.map((bill) => [bill.type, bill.number, bill.challan])).toEqual([
    ["dispatch", "10", null],
    ["dispatch", "11", null],
    [
      "return_from_customer",
      expect.stringMatching(/^RET/),
      { id: saved.id, number: "11", date: "2026-11-10", numberShared: false },
    ],
  ]);
  expect(bills[2]!.gases).toMatchObject([
    {
      quantity: 8,
      against: [{ bill: { id: first.id, number: "10" }, quantity: 6 }],
      unmatched: 2,
    },
  ]);
  expect(closing).toMatchObject([{ sent: 8, returned: 8, holding: 0 }]);
  void customer;
});

test("the stock card file labels a challan's empties by the challan", async () => {
  const { challan, oxygen, customer, get } = await start();
  await challan(oxygen(2, 1), { number: "31" });

  const file = (await get(`/api/reports/holdings.csv?partyId=${customer.id}&from=2026-11-01`)).body;

  expect(file).toContain("on challan #31");
  expect(file).not.toMatch(/RET-/);
});

test("the dashboard, pending returns and party report count a challan's empties", async () => {
  const { challan, oxygen, customer, body, held } = await start();
  const first = await challan(oxygen(6, 0), { date: "2026-11-02" });
  const today = await challan(oxygen(4, 5), { date: "2026-11-26" });

  const { received, dispatched, pendingReturns } = await body("/api/dashboard", dashboardSchema);
  const list = await body("/api/reports/pending-returns", pendingReturnListSchema);
  const { parties } = await body("/api/reports/parties?type=customer", partyReportSchema);

  expect(received).toEqual({ quantity: 5, gases: [held("Medical oxygen", 5)] });
  expect(dispatched.quantity).toBe(4);
  expect(pendingReturns).toMatchObject({ quantity: 5, customers: 1 });
  expect(list.rows.map((row) => [row.bill.number, row.pending])).toEqual([
    [first.number, 1],
    [today.number, 4],
  ]);
  // 10 sent and 5 back. The party's last bill is the challan, not its return.
  expect(parties).toMatchObject([
    {
      id: customer.id,
      holding: { total: 5 },
      lastBill: { id: today.id, type: "dispatch", number: today.number },
    },
  ]);
});
