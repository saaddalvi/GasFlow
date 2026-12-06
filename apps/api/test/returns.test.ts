import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency, with a customer who brings cylinders back. */
async function start(options?: { startDate: string | null }) {
  const agency = await startAgency(options);
  const customer = await agency.addParty("customer", "City Hospital");
  return { ...agency, customer };
}

test("pending cylinders are listed oldest first, one row for each bill and gas", async () => {
  const { customer, enter, dispatch, asLines, gas, pending } = await start();
  const later = await dispatch(customer.id, {
    number: "88",
    date: "2026-11-20",
  });
  // Two lines of one gas make one row.
  const earlier = await dispatch(customer.id, {
    number: "1234",
    date: "2026-11-12",
    lines: asLines([
      { gas: "Medical oxygen", fillState: "filled", quantity: 4 },
      { gas: "Argon", quantity: 2 },
      { gas: "Medical oxygen", quantity: 1 },
    ]),
  });
  const opening = await enter(customer.id, [{ gas: "Nitrogen", quantity: 7 }]);
  const row = (bill: typeof opening, name: string, sent: number, daysOut: number) => ({
    bill: {
      id: bill.id,
      type: bill.type,
      number: bill.number,
      date: bill.date,
    },
    gas: { id: gas(name).id, name },
    sent,
    returned: 0,
    writtenOff: 0,
    pending: sent,
    daysOut,
    // None is past the limit of 30 days.
    overdue: false,
  });

  expect(await pending(customer.id)).toEqual([
    // Opening stock counts its days from the start date.
    row(opening, "Nitrogen", 7, 25),
    row(earlier, "Medical oxygen", 5, 14),
    row(earlier, "Argon", 2, 14),
    row(later, "Medical oxygen", 5, 6),
  ]);
});

test("a return lowers what is pending on the bill it is matched to, and no other", async () => {
  const { customer, dispatch, receive, against, asLines, pending } = await start();
  const first = await dispatch(customer.id, {
    date: "2026-11-12",
    lines: asLines([
      { gas: "Medical oxygen", quantity: 2 },
      { gas: "Medical oxygen", quantity: 3 },
    ]),
  });
  await dispatch(customer.id, { date: "2026-11-20" });

  // More than either line of the first bill holds, then the rest of it but one.
  await receive(customer.id, [against(first, "Medical oxygen", 3)]);
  await receive(customer.id, [against(first, "Medical oxygen", 1)]);

  expect(await pending(customer.id)).toMatchObject([
    { bill: { id: first.id }, sent: 5, returned: 4, pending: 1 },
    { sent: 5, returned: 0, pending: 5 },
  ]);
});

test("the customer's holding equals pending, and the shop gains what came back", async () => {
  const { shop, customer, enter, dispatch, receive, against, pending, figures } = await start();
  await enter(shop.id, [{ gas: "Medical oxygen", fillState: "filled", quantity: 40 }]);
  const opening = await enter(customer.id, [{ gas: "Medical oxygen", quantity: 4 }]);
  const sent = await dispatch(customer.id, { date: "2026-11-10" });
  const held = async () => (await pending(customer.id)).reduce((sum, row) => sum + row.pending, 0);

  await receive(customer.id, [
    against(sent, "Medical oxygen", 3),
    against(opening, "Medical oxygen", 1),
  ]);

  expect(await figures("Medical oxygen")).toMatchObject({
    shop: { filled: 35, empty: 4, defective: 0 },
    customers: 5,
    total: 44,
  });
  expect(await held()).toBe(5);

  // A bill entered late, dated in the past, adds to both.
  await dispatch(customer.id, { date: "2026-11-05" });

  expect(await figures("Medical oxygen")).toMatchObject({ customers: 10 });
  expect(await held()).toBe(10);
});

test("a return counts from its own date", async () => {
  const { customer, dispatch, receive, against, figures } = await start();
  const sent = await dispatch(customer.id, { date: "2026-11-10" });

  await receive(customer.id, [against(sent, "Medical oxygen", 3)], { date: "2026-11-15" });

  expect(await figures("Medical oxygen", "date=2026-11-14")).toMatchObject({ customers: 5 });
  expect(await figures("Medical oxygen", "date=2026-11-15")).toMatchObject({ customers: 2 });
});

test("the picker lists active customers with what each has pending", async () => {
  const agency = await start();
  const { app, staff, shop, customer, addParty, enter, dispatch, receive, against } = agency;
  const clinic = await addParty("customer", "Apollo Clinic");
  const gone = await addParty("customer", "Zed Labs");
  await addParty("refiller", "Zenith Gases");
  await app.inject({
    method: "PATCH",
    url: `/api/parties/${gone.id}`,
    headers: staff.headers,
    payload: { active: false },
  });
  await enter(shop.id, [{ gas: "Argon", quantity: 9 }]);
  await enter(customer.id, [{ gas: "Argon", quantity: 3 }]);
  const sent = await dispatch(customer.id);
  await receive(customer.id, [against(sent, "Medical oxygen", 1)]);

  expect(await agency.returnCustomers()).toEqual({
    customers: [
      { id: clinic.id, name: "Apollo Clinic", mobile: null, pending: 0 },
      { id: customer.id, name: "City Hospital", mobile: null, pending: 7 },
    ],
    total: 2,
    page: 1,
    pageSize: 50,
  });
  expect(await agency.returnCustomers("search=hosp")).toMatchObject({
    customers: [{ id: customer.id }],
    total: 1,
  });
});

test("a dispatch bill shows what was sent, returned and pending, and each return", async () => {
  const { staff, customer, dispatch, receive, against, viewBill, me } = await start();
  const sent = await dispatch(customer.id, { date: "2026-11-12" });
  expect(sent.returns).toMatchObject({
    sent: 5,
    returned: 0,
    pending: 5,
    status: "open",
    entries: [],
  });

  const later = await receive(customer.id, [against(sent, "Medical oxygen", 1)]);
  const earlier = await receive(customer.id, [against(sent, "Medical oxygen", 2)], {
    date: "2026-11-15",
  });

  const oxygen = { id: expect.any(String) as string, name: "Medical oxygen" };
  const enteredBy = { id: (await me(staff.headers)).id, displayName: "Ravi Shah" };
  expect((await viewBill(sent.id)).returns).toEqual({
    sent: 5,
    returned: 3,
    writtenOff: 0,
    pending: 2,
    status: "partly_returned",
    gases: [{ gas: oxygen, sent: 5, returned: 3, writtenOff: 0, pending: 2 }],
    // By their dates, whenever they were entered.
    entries: [
      {
        id: earlier.id,
        type: "return_from_customer",
        number: earlier.number,
        challan: earlier.challan,
        date: "2026-11-15",
        quantity: 2,
        gases: [{ gas: oxygen, quantity: 2 }],
        enteredBy,
      },
      {
        id: later.id,
        type: "return_from_customer",
        number: later.number,
        challan: later.challan,
        date: "2026-11-26",
        quantity: 1,
        gases: [{ gas: oxygen, quantity: 1 }],
        enteredBy,
      },
    ],
  });
  expect(earlier.challan).toEqual({
    id: expect.any(String) as string,
    number: expect.any(String) as string,
  });
});

test("a bill is closed once nothing is pending on any gas", async () => {
  const { customer, dispatch, asLines, receive, against, viewBill } = await start();
  const sent = await dispatch(customer.id, {
    lines: asLines([
      { gas: "Medical oxygen", fillState: "filled", quantity: 2 },
      { gas: "Argon", quantity: 1 },
      { gas: "Medical oxygen", quantity: 1 },
    ]),
  });
  const returns = async () => (await viewBill(sent.id)).returns;

  await receive(customer.id, [against(sent, "Medical oxygen", 3)]);

  expect(await returns()).toMatchObject({
    sent: 4,
    returned: 3,
    pending: 1,
    status: "partly_returned",
    gases: [
      { gas: { name: "Medical oxygen" }, sent: 3, returned: 3, pending: 0 },
      { gas: { name: "Argon" }, sent: 1, returned: 0, pending: 1 },
    ],
  });

  await receive(customer.id, [against(sent, "Argon", 1)]);

  expect(await returns()).toMatchObject({ returned: 4, pending: 0, status: "closed" });
});

test("a return covering several gases is listed once on each bill, with only its share", async () => {
  const { customer, dispatch, asLines, receive, against, viewBill } = await start();
  const sent = await dispatch(customer.id, {
    date: "2026-11-10",
    lines: asLines([
      { gas: "Medical oxygen", quantity: 4 },
      { gas: "Argon", quantity: 2 },
    ]),
  });
  const other = await dispatch(customer.id, { date: "2026-11-12" });

  await receive(customer.id, [
    against(sent, "Argon", 2),
    against(sent, "Medical oxygen", 4),
    against(other, "Medical oxygen", 2),
  ]);

  expect((await viewBill(sent.id)).returns?.entries).toMatchObject([
    {
      quantity: 6,
      gases: [
        { gas: { name: "Medical oxygen" }, quantity: 4 },
        { gas: { name: "Argon" }, quantity: 2 },
      ],
    },
  ]);
  expect((await viewBill(other.id)).returns?.entries).toMatchObject([
    { quantity: 2, gases: [{ gas: { name: "Medical oxygen" }, quantity: 2 }] },
  ]);
});

test("a customer's opening stock shows its returns like a dispatch bill", async () => {
  const { customer, enter, receive, against, viewBill } = await start();
  const opening = await enter(customer.id, [{ gas: "Argon", quantity: 3 }]);

  await receive(customer.id, [against(opening, "Argon", 1)]);

  expect((await viewBill(opening.id)).returns).toMatchObject({
    sent: 3,
    returned: 1,
    pending: 2,
    status: "partly_returned",
    entries: [{ quantity: 1 }],
  });
});

test("only bills that cylinders are pending on show returns", async () => {
  const agency = await start();
  const { shop, customer, addParty, enter, send, refillerReturn, dispatch, receive } = agency;
  const refiller = await addParty("refiller", "Zenith Gases");
  const oxygen = [{ gas: "Medical oxygen", quantity: 5 }];
  const sent = await dispatch(customer.id);
  const received = await receive(customer.id, [agency.against(sent, "Medical oxygen", 1)]);
  const others = [
    await enter(shop.id, oxygen),
    await enter(refiller.id, oxygen),
    await send(refiller.id),
    await refillerReturn(refiller.id),
    await agency.viewBill(received.id),
  ];

  expect(others.map((bill) => bill.returns)).toEqual(others.map(() => null));
});

const NOTHING = "0b8f2c6e-1f4a-4d0b-9c55-999999999999";

test.each([
  ["date=2026-11-26", 400, "Choose a customer."],
  ["customerId=NOBODY&date=2026-11-26", 400, "Choose a customer."],
  [`customerId=${NOTHING}&date=2026-11-26`, 404, "There is no such party."],
  [`customerId=${NOTHING}`, 400, "Choose the return date."],
])("asking for pending rows with %s is refused", async (query, status, message) => {
  const { get } = await start();

  const response = await get(`/api/returns/pending?${query}`);

  expect(response.statusCode).toBe(status);
  expect(response.json()).toMatchObject({ message });
});

test("an empties-only challan can no longer be saved through the old Receive empties endpoint", async () => {
  const { app, staff, customer } = await start();

  const response = await app.inject({
    method: "POST",
    url: "/api/returns",
    headers: staff.headers,
    payload: { customerId: customer.id, date: "2026-11-26", allocations: [] },
  });

  expect(response.statusCode).toBe(404);
});
