import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency, with a customer who can give empties back. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");

  /** A challan with one line of oxygen unless told otherwise, saved as staff. */
  function challan(
    lines: Parameters<typeof agency.asDispatchLines>[0],
    change: object = {},
    customerId = customer.id,
  ) {
    return agency.dispatch(customerId, { lines: agency.asDispatchLines(lines), ...change });
  }

  const oxygen = (filled: number, empty: number) => [{ gas: "Medical oxygen", filled, empty }];

  return { ...agency, customer, challan, oxygen };
}

test("empties on a challan clear the oldest pending cylinders, and the holding follows", async () => {
  const { customer, challan, oxygen, viewBill, pending, figures } = await start();
  const first = await challan(oxygen(6, 0), { date: "2026-11-02" });
  const second = await challan(oxygen(4, 0), { date: "2026-11-03" });

  const saved = await challan(oxygen(10, 5), { date: "2026-11-10" });

  expect(saved.empties).toEqual({
    returnId: expect.any(String),
    quantity: 5,
    unmatched: 0,
    gases: [
      {
        gas: expect.objectContaining({ name: "Medical oxygen" }),
        empty: 5,
        cleared: [{ bill: { id: first.id, type: "dispatch", number: first.number }, quantity: 5 }],
        unmatched: 0,
      },
    ],
  });
  expect(saved.lines).toMatchObject([{ fillState: "filled", quantity: 10 }]);
  // The challan's own page says the same.
  expect((await viewBill(saved.id)).empties).toEqual(saved.empties);
  expect(await pending(customer.id, "2026-11-10")).toMatchObject([
    { bill: { id: first.id }, sent: 6, returned: 5, pending: 1 },
    { bill: { id: second.id }, pending: 4 },
    { bill: { id: saved.id }, sent: 10, returned: 0, pending: 10 },
  ]);
  // The 10 held became 20 with the 10 sent, then 15 with 5 coming back.
  expect(await figures("Medical oxygen")).toMatchObject({
    shop: { filled: -20, empty: 5, defective: 0 },
    customers: 15,
  });
  // The earlier bill's page lists the return against it.
  expect((await viewBill(first.id)).returns?.entries).toMatchObject([
    { id: saved.empties!.returnId, type: "return_from_customer", quantity: 5 },
  ]);
});

test("empties go to opening stock before a dispatch bill of the same date", async () => {
  const { customer, challan, oxygen, enter, viewBill } = await start();
  const opening = await enter(customer.id, [{ gas: "Medical oxygen", quantity: 4 }]);
  const sent = await challan(oxygen(3, 0), { date: "2026-11-01" });

  const saved = await challan(oxygen(0, 5), { date: "2026-11-10" });

  expect(saved.empties?.gases[0]).toMatchObject({
    cleared: [
      { bill: { id: opening.id, type: "opening_stock" }, quantity: 4 },
      { bill: { id: sent.id, type: "dispatch" }, quantity: 1 },
    ],
    unmatched: 0,
  });
  expect((await viewBill(sent.id)).returns).toMatchObject({ returned: 1, pending: 2 });
});

test("an earlier challan of the same day can be cleared, and a later date cannot", async () => {
  const { customer, challan, oxygen, pending } = await start();
  const sameDay = await challan(oxygen(3, 0), { date: "2026-11-10" });
  await challan(oxygen(3, 0), { date: "2026-11-11" });

  const saved = await challan(oxygen(0, 5), { date: "2026-11-10" });

  expect(saved.empties).toMatchObject({
    quantity: 5,
    unmatched: 2,
    gases: [{ cleared: [{ bill: { id: sameDay.id }, quantity: 3 }], unmatched: 2 }],
  });
  // Only the later one still has any pending.
  expect(await pending(customer.id, "2026-11-11")).toMatchObject([
    { bill: { date: "2026-11-11" }, pending: 3 },
  ]);
});

test("a challan never clears itself", async () => {
  const { challan, oxygen, viewBill } = await start();

  const saved = await challan(oxygen(5, 5));

  expect(saved.empties).toMatchObject({ quantity: 5, unmatched: 5 });
  expect(saved.empties?.gases[0]?.cleared).toEqual([]);
  expect((await viewBill(saved.id)).returns).toMatchObject({ sent: 5, returned: 0, pending: 5 });
});

test("empties beyond what is pending are unmatched, listed, and can be matched later", async () => {
  const { customer, challan, oxygen, unmatchedList, match, against, viewBill } = await start();
  const earlier = await challan(oxygen(3, 0), { date: "2026-11-05" });

  const saved = await challan(oxygen(0, 5), { date: "2026-11-10" });

  expect(saved.empties).toMatchObject({ quantity: 5, unmatched: 2 });
  const { rows } = await unmatchedList();
  expect(rows).toMatchObject([
    {
      return: { id: saved.empties!.returnId },
      customer: { id: customer.id },
      gas: { name: "Medical oxygen" },
      quantity: 2,
    },
  ]);

  // The missing challan is entered afterwards, dated before the empties.
  const missing = await challan(oxygen(4, 0), { date: "2026-11-08" });
  expect(
    await match({ id: saved.empties!.returnId }, against(missing, "Medical oxygen", 2)),
  ).toEqual({ unmatched: 0 });
  expect((await viewBill(missing.id)).returns).toMatchObject({ returned: 2, pending: 2 });
  expect((await viewBill(earlier.id)).returns).toMatchObject({ returned: 3, pending: 0 });
});

test("a customer with nothing pending can still give empties back", async () => {
  const { challan, oxygen, unmatchedList, figures } = await start();

  const saved = await challan(oxygen(0, 3));

  expect(saved.lines).toEqual([]);
  expect(saved.empties).toMatchObject({ quantity: 3, unmatched: 3 });
  expect((await unmatchedList()).rows).toMatchObject([{ quantity: 3 }]);
  expect(await figures("Medical oxygen")).toMatchObject({
    shop: { filled: 0, empty: 3, defective: 0 },
    customers: -3,
  });
});

test("a challan with only filled cylinders takes no empties back", async () => {
  const { challan, oxygen, viewBill, bills } = await start();

  const saved = await challan(oxygen(5, 0));

  expect(saved.empties).toBeNull();
  expect((await viewBill(saved.id)).empties).toBeNull();
  expect((await bills()).bills).toMatchObject([
    { id: saved.id, returns: { sent: 5, returned: 0 } },
  ]);
});

test("a challan with only empties is listed and read back", async () => {
  const { challan, oxygen, bills, viewBill } = await start();

  const saved = await challan(oxygen(0, 2));

  expect((await viewBill(saved.id)).returns).toBeNull();
  expect((await bills("type=dispatch")).bills).toMatchObject([
    { id: saved.id, lines: [], returns: null },
  ]);
});

test("several lines of one gas are combined when empties are matched", async () => {
  const { challan, viewBill } = await start();
  const earlier = await challan([{ gas: "Argon", filled: 10 }], { date: "2026-11-05" });

  const saved = await challan(
    [
      { gas: "Argon", filled: 2, empty: 3 },
      { gas: "Medical oxygen", filled: 1 },
      { gas: "Argon", filled: 1, empty: 4 },
    ],
    { date: "2026-11-10" },
  );

  expect(saved.lines).toMatchObject([
    { gas: { name: "Argon" }, quantity: 2 },
    { gas: { name: "Medical oxygen" }, quantity: 1 },
    { gas: { name: "Argon" }, quantity: 1 },
  ]);
  expect(saved.empties?.gases).toMatchObject([
    { gas: { name: "Argon" }, empty: 7, cleared: [{ bill: { id: earlier.id }, quantity: 7 }] },
  ]);
  expect((await viewBill(earlier.id)).returns).toMatchObject({ returned: 7, pending: 3 });
});

test("each gas is matched on its own", async () => {
  const { challan, viewBill } = await start();
  const earlier = await challan(
    [
      { gas: "Argon", filled: 4 },
      { gas: "Medical oxygen", filled: 2 },
    ],
    { date: "2026-11-05" },
  );

  const saved = await challan(
    [
      { gas: "Medical oxygen", empty: 3 },
      { gas: "Argon", empty: 1 },
    ],
    { date: "2026-11-10" },
  );

  expect(saved.empties?.gases).toMatchObject([
    { gas: { name: "Medical oxygen" }, empty: 3, cleared: [{ quantity: 2 }], unmatched: 1 },
    { gas: { name: "Argon" }, empty: 1, cleared: [{ quantity: 1 }], unmatched: 0 },
  ]);
  expect((await viewBill(earlier.id)).returns).toMatchObject({ returned: 3, pending: 3 });
});

test.each([
  ["neither quantity", { filled: 0, empty: 0 }],
  ["a fractional empty quantity", { filled: 1, empty: 0.5 }],
  ["a negative empty quantity", { filled: 1, empty: -1 }],
  ["no empty quantity", { filled: 1 }],
])("a line with %s is refused and nothing is saved", async (_case, quantities) => {
  const { customer, gas, postBill, dispatchFor, bills } = await start();

  const response = await postBill(
    dispatchFor(customer.id, { lines: [{ gasId: gas("Argon").id, ...quantities }] }),
  );

  expect(response.statusCode).toBe(400);
  expect((await bills()).total).toBe(0);
});

test("a gas that does not exist is refused on an empty-only line", async () => {
  const { customer, postBill, dispatchFor, bills } = await start();

  const response = await postBill(
    dispatchFor(customer.id, {
      lines: [{ gasId: "3f1c2b6e-8d1a-4c52-9a0e-5b7d6c1f2a90", filled: 0, empty: 2 }],
    }),
  );

  expect(response.statusCode).toBe(404);
  expect((await bills()).total).toBe(0);
});

test("empties saved at the same moment never return more than a bill has pending", async () => {
  const {
    customer,
    challan,
    oxygen,
    dispatchFor,
    asDispatchLines,
    postBill,
    viewBill,
    unmatchedList,
    openConnections,
  } = await start();
  const earlier = await challan(oxygen(5, 0), { date: "2026-11-05" });
  await openConnections();

  const responses = await Promise.all(
    [1, 2, 3].map(() =>
      postBill(
        dispatchFor(customer.id, {
          date: "2026-11-10",
          lines: asDispatchLines(oxygen(0, 3)),
        }),
      ),
    ),
  );

  expect(responses.map((response) => response.statusCode)).toEqual([201, 201, 201]);
  expect((await viewBill(earlier.id)).returns).toMatchObject({ returned: 5, pending: 0 });
  // 9 came back and 5 were pending.
  const unmatched = (await unmatchedList()).rows.reduce((sum, row) => sum + row.quantity, 0);
  expect(unmatched).toBe(4);
});

test("cancelling a challan cancels its empties and its cylinders are pending again", async () => {
  const { customer, challan, oxygen, cancel, viewBill, pending, postCancel, admin, unmatchedList } =
    await start();
  const earlier = await challan(oxygen(5, 0), { date: "2026-11-05" });
  const saved = await challan(oxygen(0, 7), { date: "2026-11-10" });

  // The empties cannot be cancelled on their own.
  const alone = await postCancel({ id: saved.empties!.returnId }, undefined, admin);
  expect(alone.statusCode).toBe(409);
  expect((await viewBill(earlier.id)).returns).toMatchObject({ returned: 5 });

  await cancel(saved);

  expect(await pending(customer.id)).toMatchObject([{ bill: { id: earlier.id }, pending: 5 }]);
  expect((await viewBill(saved.id)).empties).toBeNull();
  expect((await unmatchedList()).rows).toEqual([]);
});

test("a challan that took back empties cannot be corrected yet", async () => {
  const { challan, oxygen, correctionFor, postCorrection, admin, viewBill } = await start();
  const saved = await challan(oxygen(5, 2));

  const response = await postCorrection(
    saved,
    correctionFor(await viewBill(saved.id), { notes: "Typo" }),
    admin,
  );

  expect(response.statusCode).toBe(409);
});
