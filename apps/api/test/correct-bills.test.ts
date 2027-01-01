import { billSchema, type Bill } from "@gasflow/shared";
import { expect, test } from "vitest";
import { START_DATE, startAgency } from "./support/agency";

/** The agency, with a customer to send cylinders to. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  return { ...agency, customer };
}

test("staff correct a dispatch bill, and every figure follows", async () => {
  const agency = await start();
  const { customer, addParty, asLines, dispatch, correctionFor, postCorrection } = agency;
  const other = await addParty("customer", "Lotus Clinic");
  const sent = await dispatch(customer.id, { number: "1234" });

  const response = await postCorrection(
    sent,
    correctionFor(sent, {
      number: "88",
      date: "2026-11-20",
      customerId: other.id,
      notes: "  Went to the clinic.  ",
      lines: asLines([
        { gas: "Argon", quantity: 2 },
        { gas: "Medical oxygen", quantity: 3 },
      ]),
    }),
  );

  expect(response.statusCode).toBe(200);
  const corrected = billSchema.parse(response.json());
  expect(corrected).toMatchObject({
    id: sent.id,
    type: "dispatch",
    number: "88",
    date: "2026-11-20",
    status: "posted",
    to: { id: other.id },
    notes: "Went to the clinic.",
    lines: [
      { gas: { name: "Argon" }, quantity: 2 },
      { gas: { name: "Medical oxygen" }, quantity: 3 },
    ],
    // Correcting a bill does not change who entered it.
    enteredBy: sent.enteredBy,
    enteredAt: sent.enteredAt,
  });
  expect(await agency.viewBill(sent.id)).toEqual(corrected);
  expect(await agency.pending(customer.id)).toEqual([]);
  expect(await agency.pending(other.id)).toMatchObject([
    { bill: { id: sent.id, number: "88" }, gas: { name: "Argon" }, pending: 2 },
    { bill: { id: sent.id }, gas: { name: "Medical oxygen" }, pending: 3 },
  ]);
  expect(await agency.figures("Medical oxygen")).toMatchObject({
    shop: -3,
    customers: 3,
  });
  expect(await agency.figures("Argon", "date=2026-11-20")).toMatchObject({ customers: 2 });
});

const NOT_THEIRS =
  "You can correct only bills you entered today. Ask an admin to correct this one.";

/** One line of five, raised to six: a correction nothing stands in the way of. */
const six = ({ asLines }: Awaited<ReturnType<typeof start>>) => ({
  lines: asLines([{ gas: "Medical oxygen", quantity: 6 }]),
});

test("staff cannot correct a bill that someone else entered", async () => {
  const agency = await start();
  const { signIn, customer, dispatch, correctionFor, postCorrection, viewBill } = agency;
  const colleague = await signIn({ displayName: "Meena Iyer" });
  const sent = await dispatch(customer.id);

  const response = await postCorrection(sent, correctionFor(sent, six(agency)), colleague);

  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ message: NOT_THEIRS });
  expect(await viewBill(sent.id)).toEqual(sent);
});

test.each([
  // Midnight in India is 18:30 the evening before in UTC.
  ["as the day starts", "2026-11-25T18:30:00.000Z", "2026-11-25T18:30:00.000Z"],
  ["until the day ends", "2026-11-25T18:30:00.000Z", "2026-11-26T18:29:59.999Z"],
])("staff correct a bill they entered today in India, %s", async (_case, entered, askedAt) => {
  const agency = await start();
  const { clock, customer, dispatch, correctionFor, postCorrection } = agency;
  clock.set(entered);
  const sent = await dispatch(customer.id);
  clock.set(askedAt);

  const response = await postCorrection(sent, correctionFor(sent, six(agency)));

  expect(response.statusCode).toBe(200);
});

test.each([
  // A minute apart, on either side of midnight in India, on one day in UTC.
  ["a minute before midnight", "2026-11-26T18:29:00.000Z", "2026-11-26T18:30:00.000Z"],
  ["on an earlier day", "2026-11-20T06:30:00.000Z", "2026-11-26T06:30:00.000Z"],
])("staff cannot correct a bill they entered %s", async (_case, entered, askedAt) => {
  const agency = await start();
  const { clock, customer, dispatch, correctionFor, postCorrection, viewBill } = agency;
  clock.set(entered);
  const sent = await dispatch(customer.id, { date: "2026-11-20" });
  clock.set(askedAt);

  const response = await postCorrection(sent, correctionFor(sent, six(agency)));

  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ message: NOT_THEIRS });
  expect(await viewBill(sent.id)).toEqual(sent);
});

test("an admin corrects any bill, whoever entered it and whenever", async () => {
  const agency = await start();
  const { clock, admin, customer, dispatch, correctionFor, postCorrection } = agency;
  const sent = await dispatch(customer.id);
  clock.set("2027-03-15T06:30:00.000Z");

  const response = await postCorrection(sent, correctionFor(sent, six(agency)), admin);

  expect(response.statusCode).toBe(200);
  expect(billSchema.parse(response.json()).lines).toMatchObject([{ quantity: 6 }]);
});

test("only an admin corrects opening stock, even for someone who entered it today", async () => {
  const { identity, signIn, customer, asLines, postOpeningStock, ...agency } = await start();
  const former = await signIn({ displayName: "Meena Iyer", isAdmin: true });
  const saved = await postOpeningStock(
    { partyId: customer.id, lines: asLines([{ gas: "Argon", quantity: 1 }]) },
    former,
  );
  const opening = billSchema.parse(saved.json());
  identity.removeAdmin(former.identityId);

  for (const person of [former, undefined]) {
    const response = await agency.postCorrection(opening, agency.correctionFor(opening), person);

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ message: "Only an admin can correct opening stock." });
  }
  expect(await agency.viewBill(opening.id)).toEqual(opening);
});

test.each(["staff", "admin"] as const)("a return is never corrected, by %s", async (who) => {
  const agency = await start();
  const { customer, dispatch, receiveBeforeChallans, against, correctionFor, postCorrection } =
    agency;
  const { viewBill } = agency;
  const sent = await dispatch(customer.id);
  const returned = await receiveBeforeChallans(customer.id, [against(sent, "Medical oxygen", 2)]);

  // Even sent as though it were a bill that can be.
  const response = await postCorrection(returned, correctionFor(sent), agency[who]);

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message: "A return cannot be corrected. Cancel it and record it again.",
  });
  expect(await viewBill(returned.id)).toEqual(returned);
});

test.each(["staff", "admin"] as const)(
  "the return on a challan is corrected only through its challan, by %s",
  async (who) => {
    const agency = await start();
    const { customer, dispatch, receive, against, correctionFor, postCorrection, viewBill } =
      agency;
    const sent = await dispatch(customer.id);
    const returned = await receive(customer.id, [against(sent, "Medical oxygen", 2)]);

    const response = await postCorrection(returned, correctionFor(sent), agency[who]);

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      message: "These empties were written on a challan. Correct the challan to change them.",
    });
    expect((await viewBill(returned.id)).lines).toEqual(returned.lines);
  },
);

test("a cancelled bill cannot be corrected", async () => {
  const agency = await start();
  const { customer, dispatch, cancel, correctionFor, postCorrection, viewBill } = agency;
  const sent = await dispatch(customer.id);
  const cancelled = await cancel(sent);

  const response = await postCorrection(sent, correctionFor(sent, six(agency)));

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message: "This bill has been cancelled, so it cannot be corrected.",
  });
  expect(await viewBill(sent.id)).toEqual(cancelled);
});

test("a correction cannot change the type of a bill", async () => {
  const { customer, dispatch, addCylindersFor, postCorrection, viewBill } = await start();
  const sent = await dispatch(customer.id);

  const response = await postCorrection(sent, addCylindersFor());

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message: "The type of a bill cannot be changed. Cancel it and enter it again.",
  });
  expect(await viewBill(sent.id)).toEqual(sent);
});

test.each(["0b8f2c6e-1f4a-4d0b-9c55-999999999999", "1234"])(
  "there is no bill %s to correct",
  async (id) => {
    const { customer, dispatchFor, postCorrection } = await start();

    const response = await postCorrection({ id }, dispatchFor(customer.id));

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ message: "There is no such bill." });
  },
);

test.each([
  ["no type", { type: undefined }, "Choose the type of bill."],
  ["a return's type", { type: "return_from_customer" }, "Choose the type of bill."],
  ["no lines", { lines: [] }, "Add at least one line."],
  ["a blank number", { number: " " }, "Enter the challan number."],
])("a correction with %s is refused", async (_case, change, message) => {
  const { customer, dispatch, correctionFor, postCorrection, viewBill } = await start();
  const sent = await dispatch(customer.id);

  const response = await postCorrection(sent, correctionFor(sent, change));

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ message });
  expect(await viewBill(sent.id)).toEqual(sent);
});

test("someone signed out cannot correct a bill", async () => {
  const { app, customer, dispatch, correctionFor, viewBill } = await start();
  const sent = await dispatch(customer.id);

  const response = await app.inject({
    method: "PUT",
    url: `/api/bills/${sent.id}`,
    payload: correctionFor(sent),
  });

  expect(response.statusCode).toBe(401);
  expect(await viewBill(sent.id)).toEqual(sent);
});

/** Asserts that the admin's correction is turned down and the bill left as it was. */
async function expectRefused(
  { admin, correctionFor, postCorrection, viewBill }: Awaited<ReturnType<typeof start>>,
  bill: Bill,
  change: object,
  status: number,
  message: string,
) {
  const response = await postCorrection(bill, correctionFor(bill, change), admin);

  expect(response.statusCode).toBe(status);
  expect(response.json()).toMatchObject({ message });
  expect(await viewBill(bill.id)).toEqual(bill);
}

test("a bill cannot be corrected to a date before the start date", async () => {
  const agency = await start();
  const sent = await agency.dispatch(agency.customer.id);

  await expectRefused(
    agency,
    sent,
    { date: "2026-10-31" },
    409,
    "A bill cannot be dated before the start date.",
  );
  expect((await agency.correct(sent, { date: START_DATE })).date).toBe(START_DATE);
});

test("a bill can take the number of another dispatch with no confirmation", async () => {
  const { customer, dispatch, correct, viewBill } = await start();
  await dispatch(customer.id, { number: "ab-1" });
  const sent = await dispatch(customer.id, { number: "1234" });

  const corrected = await correct(sent, { number: "AB-1" });

  expect(corrected.number).toBe("AB-1");
  expect((await viewBill(sent.id)).number).toBe("AB-1");
});

test("a correction that still sends the old confirmation flag succeeds", async () => {
  const { customer, dispatch, correctionFor, postCorrection, admin } = await start();
  await dispatch(customer.id, { number: "ab-1" });
  const sent = await dispatch(customer.id, { number: "1234" });

  const response = await postCorrection(
    sent,
    correctionFor(sent, { number: "AB-1", repeatConfirmed: true }),
    admin,
  );

  expect(response.statusCode).toBe(200);
});

test("correcting a bill that keeps a shared number saves as usual", async () => {
  const { customer, dispatch, correct } = await start();
  await dispatch(customer.id, { number: "55" });
  const repeat = await dispatch(customer.id, { number: "55" });

  const corrected = await correct(repeat, { notes: "Gate pass 3" });

  expect(corrected).toMatchObject({ number: "55", notes: "Gate pass 3" });
});

test("a number that only differs in capitals from the bill's own is not a change", async () => {
  const { customer, dispatch, correct } = await start();
  await dispatch(customer.id, { number: "ab-9" });
  const repeat = await dispatch(customer.id, { number: "ab-9" });

  const corrected = await correct(repeat, { number: "AB-9" });

  expect(corrected.number).toBe("AB-9");
});

test("a bill can be corrected to a cancelled bill's number", async () => {
  const { customer, dispatch, cancel, correct } = await start();
  await cancel(await dispatch(customer.id, { number: "31" }));
  const sent = await dispatch(customer.id, { number: "32" });

  expect((await correct(sent, { number: "31" })).number).toBe("31");
});

test("both the corrected number and the one given up can be used again", async () => {
  const { customer, dispatch, dispatchFor, postBill, correct } = await start();
  const sent = await dispatch(customer.id, { number: "1234" });

  await correct(sent, { number: "1235" });

  expect((await postBill(dispatchFor(customer.id, { number: "1235" }))).statusCode).toBe(201);
  expect((await postBill(dispatchFor(customer.id, { number: "1234" }))).statusCode).toBe(201);
});

test.each(["shop", "customer"] as const)(
  "an admin corrects a %s's opening stock, which keeps its party, date and number",
  async (type) => {
    const agency = await start();
    const party = type === "shop" ? agency.shop : await agency.addParty(type, "Lotus");
    const wrong = await agency.enter(party.id, [{ gas: "Argon", quantity: 7 }]);

    const corrected = await agency.correct(wrong, {
      lines: agency.asLines([{ gas: "Argon", quantity: 2 }]),
      // None of these is part of a correction to opening stock.
      partyId: agency.customer.id,
      number: "MINE-1",
      date: "2026-11-20",
    });

    expect(corrected).toMatchObject({
      type: "opening_stock",
      number: wrong.number,
      date: START_DATE,
      to: wrong.to,
      lines: [{ gas: { name: "Argon" }, quantity: 2 }],
    });
    expect(await agency.figures("Argon", `date=${START_DATE}`)).toMatchObject({ total: 2 });
  },
);

test("a dispatch cannot be corrected to go to the shop", async () => {
  const agency = await start();
  const bill = await agency.dispatch(agency.customer.id);
  const { id, name } = agency.shop;

  await expectRefused(
    agency,
    bill,
    { customerId: id },
    409,
    `${name} is not a customer. A dispatch goes to a customer.`,
  );
});

/** Makes a party or gas inactive, as an admin does. */
async function retire(
  { app, admin }: Awaited<ReturnType<typeof start>>,
  kind: "parties" | "gases",
  { id }: { id: string },
) {
  const response = await app.inject({
    method: "PATCH",
    url: `/api/${kind}/${id}`,
    headers: admin.headers,
    payload: { active: false },
  });
  expect(response.statusCode).toBe(200);
}

test("a correction cannot newly name an inactive customer, but may keep the bill's own", async () => {
  const agency = await start();
  const { customer, addParty, dispatch, correct } = agency;
  const other = await addParty("customer", "Lotus Clinic");
  const sent = await dispatch(customer.id);
  await retire(agency, "parties", other);

  await expectRefused(
    agency,
    sent,
    { customerId: other.id },
    409,
    "Lotus Clinic is inactive. Make it active first.",
  );
  // Only a customer with nothing to bring back can be made inactive.
  await agency.receive(customer.id, [agency.against(sent, "Medical oxygen", 5)]);
  await retire(agency, "parties", customer);
  expect((await correct(sent, six(agency))).lines).toMatchObject([{ quantity: 6 }]);
});

test("a correction cannot add a retired gas, but may keep one the bill has", async () => {
  const agency = await start();
  const { customer, dispatch, asLines, gas, correct } = agency;
  const sent = await dispatch(customer.id);
  await retire(agency, "gases", gas("Argon"));

  await expectRefused(
    agency,
    sent,
    { lines: asLines([{ gas: "Argon", quantity: 1 }]) },
    409,
    "Argon is retired. Bring it back to use it.",
  );
  await retire(agency, "gases", gas("Medical oxygen"));
  expect((await correct(sent, six(agency))).lines).toMatchObject([{ quantity: 6 }]);
});

test.each([
  ["customer", { customerId: "0b8f2c6e-1f4a-4d0b-9c55-999999999999" }, "There is no such party."],
  [
    "gas",
    {
      lines: [{ gasId: "0b8f2c6e-1f4a-4d0b-9c55-999999999999", quantity: 1 }],
    },
    "There is no such gas.",
  ],
])("a correction naming a %s that does not exist is refused", async (_case, change, message) => {
  const agency = await start();
  const sent = await agency.dispatch(agency.customer.id);

  await expectRefused(agency, sent, change, 404, message);
});

test("a bill never corrected has no earlier versions", async () => {
  const { customer, dispatch } = await start();

  const sent = await dispatch(customer.id);

  expect(sent).toMatchObject({ lastCorrection: null, earlierVersions: [] });
});

test("each correction keeps the version before it, with who saved it and when", async () => {
  const agency = await start();
  const { clock, admin, staff, customer, addParty, asLines, dispatch, me } = agency;
  const other = await addParty("customer", "Lotus Clinic");
  const ravi = { id: (await me(staff.headers)).id, displayName: "Ravi Shah" };
  const asha = { id: (await me(admin.headers)).id, displayName: "Asha Patil" };
  const first = await dispatch(customer.id, {
    number: "1234",
    date: "2026-11-20",
    notes: "First try.",
  });

  clock.set("2026-11-26T07:00:00.000Z");
  const saved = await agency.postCorrection(
    first,
    agency.correctionFor(first, {
      number: "1235",
      customerId: other.id,
      notes: null,
      lines: asLines([{ gas: "Argon", quantity: 2 }]),
    }),
  );
  const second = billSchema.parse(saved.json());
  clock.set("2026-11-27T08:00:00.000Z");
  const third = await agency.correct(second, { date: "2026-11-21" });

  const original = {
    number: "1234",
    date: "2026-11-20",
    from: first.from,
    to: first.to,
    notes: "First try.",
    writeOffReason: null,
    emptiesReturned: [],
    lines: first.lines,
    savedBy: ravi,
    savedAt: "2026-11-26T06:30:00.000Z",
  };
  expect(second.lastCorrection).toEqual({
    correctedBy: ravi,
    correctedAt: "2026-11-26T07:00:00.000Z",
  });
  expect(second.earlierVersions).toEqual([original]);
  expect(third.lastCorrection).toEqual({
    correctedBy: asha,
    correctedAt: "2026-11-27T08:00:00.000Z",
  });
  expect(third.earlierVersions).toEqual([
    original,
    {
      number: "1235",
      date: "2026-11-20",
      from: second.from,
      to: second.to,
      notes: null,
      writeOffReason: null,
      emptiesReturned: [],
      lines: second.lines,
      savedBy: ravi,
      savedAt: "2026-11-26T07:00:00.000Z",
    },
  ]);
  expect(await agency.viewBill(first.id)).toEqual(third);
});

test("earlier versions name parties as they were named then", async () => {
  const agency = await start();
  const { app, staff, customer, dispatch, correct, viewBill } = agency;
  const sent = await dispatch(customer.id);
  await correct(sent, six(agency));

  await app.inject({
    method: "PATCH",
    url: `/api/parties/${customer.id}`,
    headers: staff.headers,
    payload: { name: "City General Hospital" },
  });

  const bill = await viewBill(sent.id);
  expect(bill.to?.name).toBe("City General Hospital");
  expect(bill.earlierVersions).toMatchObject([{ to: { name: "City Hospital" } }]);
});

test("earlier versions count towards no figure, and stay on a cancelled bill", async () => {
  const agency = await start();
  const { customer, dispatch, correct, cancel, figures } = agency;
  const sent = await dispatch(customer.id);

  const corrected = await correct(sent, six(agency));

  expect(await figures("Medical oxygen")).toMatchObject({ customers: 6 });
  const cancelled = await cancel(corrected);
  expect(cancelled.earlierVersions).toEqual(corrected.earlierVersions);
  expect(cancelled.lastCorrection).toEqual(corrected.lastCorrection);
});

test("corrections to one bill sent at once each keep the version they replaced", async () => {
  const agency = await start();
  const { admin, customer, dispatch, correctionFor, postCorrection, viewBill } = agency;
  const sent = await dispatch(customer.id, { number: "1" });
  await agency.openConnections();

  const responses = await Promise.all(
    ["2", "3", "4", "5"].map((number) =>
      postCorrection(sent, correctionFor(sent, { number }), admin),
    ),
  );

  expect(responses.map((response) => response.statusCode)).toEqual([200, 200, 200, 200]);
  const bill = await viewBill(sent.id);
  const numbers = [...bill.earlierVersions.map((version) => version.number), bill.number];
  expect(numbers.sort()).toEqual(["1", "2", "3", "4", "5"]);
});

const ids = (bill: Bill) => bill.lines.map((line) => line.id);

test("raising a quantity on a bill with returns updates what is pending", async () => {
  const agency = await start();
  const { customer, dispatch, receive, against, correct, pending, viewBill, figures } = agency;
  const sent = await dispatch(customer.id);
  const returned = await receive(customer.id, [against(sent, "Medical oxygen", 5)]);
  expect((await viewBill(sent.id)).returns).toMatchObject({ status: "closed" });

  const corrected = await correct(sent, six(agency));

  expect(corrected.returns).toMatchObject({
    sent: 6,
    returned: 5,
    pending: 1,
    status: "partly_returned",
    entries: [{ id: returned.id, quantity: 5 }],
  });
  expect(await pending(customer.id)).toMatchObject([{ sent: 6, returned: 5, pending: 1 }]);
  expect(await figures("Medical oxygen")).toMatchObject({ customers: 1 });
});

test("a gas can be lowered to exactly what has been returned of it", async () => {
  const agency = await start();
  const { customer, dispatch, receive, against, correct, asLines } = agency;
  const sent = await dispatch(customer.id);
  await receive(customer.id, [against(sent, "Medical oxygen", 2)]);

  const corrected = await correct(sent, {
    lines: asLines([{ gas: "Medical oxygen", quantity: 2 }]),
  });

  expect(corrected.returns).toMatchObject({ sent: 2, returned: 2, pending: 0, status: "closed" });
});

test("lines with returns keep their identity through a correction", async () => {
  const { customer, dispatch, receive, against, correct, asLines, pending } = await start();
  const sent = await dispatch(customer.id, {
    lines: asLines([
      { gas: "Medical oxygen", quantity: 4 },
      { gas: "Argon", quantity: 2 },
      { gas: "Medical oxygen", quantity: 1 },
    ]),
  });
  const [oxygen, argon, smallOxygen] = ids(sent);
  await receive(customer.id, [against(sent, "Medical oxygen", 5), against(sent, "Argon", 1)]);

  // Reordered, a quantity raised and a line added.
  const corrected = await correct(sent, {
    lines: asLines([
      { gas: "Nitrogen", quantity: 3 },
      { gas: "Medical oxygen", quantity: 1 },
      { gas: "Argon", quantity: 4 },
      { gas: "Medical oxygen", quantity: 6 },
    ]),
  });

  expect(ids(corrected).slice(1)).toEqual([smallOxygen, argon, oxygen]);
  expect(ids(sent)).not.toContain(ids(corrected)[0]);
  expect(await pending(customer.id)).toMatchObject([
    { gas: { name: "Nitrogen" }, returned: 0, pending: 3 },
    { gas: { name: "Medical oxygen" }, sent: 7, returned: 5, pending: 2 },
    { gas: { name: "Argon" }, sent: 4, returned: 1, pending: 3 },
  ]);
});

test("a line with returns is kept before one without, however alike the other is", async () => {
  const { customer, dispatch, receive, against, correct, asLines } = await start();
  const sent = await dispatch(customer.id, {
    lines: asLines([
      { gas: "Medical oxygen", quantity: 5 },
      { gas: "Medical oxygen", quantity: 3 },
    ]),
  });
  // Matched to the first line of the gas.
  await receive(customer.id, [against(sent, "Medical oxygen", 2)]);

  // What is left reads as the second line did.
  const corrected = await correct(sent, {
    lines: asLines([{ gas: "Medical oxygen", quantity: 3 }]),
  });

  expect(ids(corrected)).toEqual([ids(sent)[0]]);
});

test("a change to the quantity of a line stays with that line after lines are added above it", async () => {
  const { customer, dispatch, receive, against, correct, asLines } = await start();
  const oxygen = (...quantities: number[]) =>
    asLines(quantities.map((quantity) => ({ gas: "Medical oxygen", quantity })));
  const sent = await dispatch(customer.id, { lines: oxygen(3) });
  await receive(customer.id, [against(sent, "Medical oxygen", 2)]);
  const added = await correct(sent, { lines: oxygen(5, 3) });
  expect(ids(added)[1]).toBe(ids(sent)[0]);

  const changed = await correct(added, { lines: oxygen(5, 4) });

  expect(ids(changed)).toEqual(ids(added));
});

test.each([
  ["merged into one", [5]],
  ["split another way", [2, 3]],
  ["lowered on one and raised on another", [1, 6]],
  ["put in place of by three", [1, 1, 3]],
])(
  "returns stay matched to a gas whose lines are %s, and can be cancelled",
  async (_case, quantities) => {
    const agency = await start();
    const { customer, dispatch, receive, against, correct, cancel, asLines, pending } = agency;
    const lines = (...counts: number[]) =>
      asLines(counts.map((quantity) => ({ gas: "Medical oxygen", quantity })));
    const sent = await dispatch(customer.id, { lines: lines(4, 1) });
    const first = await receive(customer.id, [against(sent, "Medical oxygen", 3)]);
    // Entered later, so that it is listed after.
    agency.clock.set("2026-11-26T07:00:00.000Z");
    const second = await receive(customer.id, [against(sent, "Medical oxygen", 2)]);

    const corrected = await correct(sent, { lines: lines(...quantities) });

    const total = quantities.reduce((sum, quantity) => sum + quantity, 0);
    expect(corrected.returns).toMatchObject({
      sent: total,
      returned: 5,
      pending: total - 5,
      entries: [
        { id: first.id, quantity: 3 },
        { id: second.id, quantity: 2 },
      ],
    });
    // Whatever is left pending can all be returned, and no more.
    if (total > 5) {
      await receive(customer.id, [against(sent, "Medical oxygen", total - 5)]);
    }
    expect(await pending(customer.id)).toEqual([]);
    await cancel(first);
    expect(await pending(customer.id)).toMatchObject([{ pending: 3 }]);
    await cancel(second);
    expect(await pending(customer.id)).toMatchObject([{ pending: 5 }]);
  },
);

/** A dispatch of 5 oxygen and 2 argon on 10 November, with returns on two later days. */
async function sendAndReceive() {
  const agency = await start();
  const { customer, dispatch, receive, against, asLines, viewBill } = agency;
  const sent = await dispatch(customer.id, {
    number: "1234",
    date: "2026-11-10",
    lines: asLines([
      { gas: "Medical oxygen", quantity: 5 },
      { gas: "Argon", quantity: 2 },
    ]),
  });
  const argon = await receive(customer.id, [against(sent, "Argon", 1)], { date: "2026-11-20" });
  const oxygen = await receive(customer.id, [against(sent, "Medical oxygen", 3)], {
    date: "2026-11-15",
  });
  // Cancelled, so it stands in nothing's way.
  const wrong = await receive(customer.id, [against(sent, "Medical oxygen", 2)], {
    date: "2026-11-12",
  });
  await agency.cancel(wrong);
  const blocking = (...returns: { id: string; number: string }[]) =>
    returns.map(({ id, number }) => ({ id, number }));
  return { ...agency, sent: await viewBill(sent.id), argon, oxygen, blocking };
}

/** Asserts that the correction is refused, naming exactly these returns. */
async function expectBlocked(
  agency: Awaited<ReturnType<typeof sendAndReceive>>,
  change: object,
  message: string,
  returns: { id: string; number: string }[],
) {
  const { admin, sent, correctionFor, postCorrection, viewBill, blocking } = agency;

  const response = await postCorrection(sent, correctionFor(sent, change), admin);

  expect(response.statusCode).toBe(409);
  expect(response.json()).toEqual(
    expect.objectContaining({ message, blockingBills: blocking(...returns) }),
  );
  expect(await viewBill(sent.id)).toEqual(sent);
}

test("the customer of a bill with returns cannot be changed", async () => {
  const agency = await sendAndReceive();
  const other = await agency.addParty("customer", "Lotus Clinic");

  await expectBlocked(
    agency,
    { customerId: other.id },
    "Challan 1234 has returns matched to it, so its customer cannot be changed. Cancel those returns first.",
    // The oldest first.
    [agency.oxygen, agency.argon],
  );
});

test.each([
  ["removed", [{ gas: "Medical oxygen", quantity: 5 }]],
  [
    "changed for another",
    [
      { gas: "Medical oxygen", quantity: 5 },
      { gas: "Nitrogen", quantity: 2 },
    ],
  ],
])("a gas with returns cannot be %s", async (_case, lines) => {
  const agency = await sendAndReceive();

  await expectBlocked(
    agency,
    { lines: agency.asLines(lines) },
    "Challan 1234 cannot have fewer than the 1 Argon returned against it. Cancel the returns in the way first, or change the correction.",
    [agency.argon],
  );
});

test("a gas cannot be lowered below what has been returned of it", async () => {
  const agency = await sendAndReceive();

  await expectBlocked(
    agency,
    {
      lines: agency.asLines([
        { gas: "Medical oxygen", quantity: 1 },
        { gas: "Medical oxygen", quantity: 1 },
        { gas: "Argon", quantity: 2 },
      ]),
    },
    "Challan 1234 cannot have fewer than the 3 Medical oxygen returned against it. Cancel the returns in the way first, or change the correction.",
    [agency.oxygen],
  );
});

test.each([
  ["after every return", "2026-11-21", ["oxygen", "argon"]],
  ["after the first return", "2026-11-16", ["oxygen"]],
] as const)("a bill with returns cannot be dated %s", async (_case, date, names) => {
  const agency = await sendAndReceive();

  await expectBlocked(
    agency,
    { date },
    "Challan 1234 cannot be dated after cylinders were returned against it. Cancel the returns in the way first, or change the correction.",
    names.map((name) => agency[name]),
  );
});

test("a bill may be dated the day of its first return, or earlier", async () => {
  const { sent, correct, argon } = await sendAndReceive();
  expect(argon).toBeDefined();

  const later = await correct(sent, { date: "2026-11-15" });

  expect(later.date).toBe("2026-11-15");
  expect((await correct(later, { date: START_DATE })).date).toBe(START_DATE);
});

test("a refusal says everything in the way, and names each return once", async () => {
  const agency = await sendAndReceive();

  await expectBlocked(
    agency,
    { date: "2026-11-21", lines: agency.asLines([{ gas: "Medical oxygen", quantity: 1 }]) },
    "Challan 1234 cannot have fewer than the 3 Medical oxygen returned against it. " +
      "Challan 1234 cannot have fewer than the 1 Argon returned against it. " +
      "Challan 1234 cannot be dated after cylinders were returned against it. " +
      "Cancel the returns in the way first, or change the correction.",
    [agency.oxygen, agency.argon],
  );
});

test("opening stock with returns cannot be lowered below them", async () => {
  const agency = await start();
  const { admin, customer, enter, receive, against, asLines, correctionFor } = agency;
  const opening = await enter(customer.id, [{ gas: "Medical oxygen", quantity: 4 }]);
  const returned = await receive(customer.id, [against(opening, "Medical oxygen", 3)]);

  const response = await agency.postCorrection(
    opening,
    correctionFor(opening, { lines: asLines([{ gas: "Medical oxygen", quantity: 2 }]) }),
    admin,
  );

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message:
      "Opening stock cannot have fewer than the 3 Medical oxygen returned against it. " +
      "Cancel the returns in the way first, or change the correction.",
    blockingBills: [{ id: returned.id, number: returned.number }],
  });
  const raised = await agency.correct(opening, {
    lines: asLines([{ gas: "Medical oxygen", quantity: 9 }]),
  });
  expect(raised.returns).toMatchObject({ sent: 9, returned: 3, pending: 6 });
  expect(ids(raised)).toEqual(ids(opening));
});

test("a return matched to a bill later stands in the way too", async () => {
  const agency = await start();
  const { admin, customer, receive, unmatchedRow, dispatch, against, match, asLines } = agency;
  const returned = await receive(customer.id, [], {
    unmatched: [unmatchedRow("Medical oxygen", 3)],
  });
  const missing = await dispatch(customer.id);
  await match(returned, against(missing, "Medical oxygen", 2));

  const response = await agency.postCorrection(
    missing,
    agency.correctionFor(missing, { lines: asLines([{ gas: "Argon", quantity: 5 }]) }),
    admin,
  );

  expect(response.json()).toMatchObject({ blockingBills: [{ id: returned.id }] });
});

test("once its returns are cancelled, a bill can be corrected in any way", async () => {
  const agency = await sendAndReceive();
  const { sent, cancel, correct, asLines, addParty, pending, argon, oxygen } = agency;
  const other = await addParty("customer", "Lotus Clinic");
  await cancel(argon);
  await cancel(oxygen);

  const corrected = await correct(sent, {
    customerId: other.id,
    date: "2026-11-25",
    lines: asLines([{ gas: "Nitrogen", quantity: 1 }]),
  });

  expect(corrected.to).toMatchObject({ id: other.id });
  expect(await pending(other.id)).toMatchObject([{ gas: { name: "Nitrogen" }, pending: 1 }]);
  expect(await pending(agency.customer.id)).toEqual([]);
});

test("whether someone may correct a bill is settled before what stands in the way", async () => {
  const agency = await sendAndReceive();
  const colleague = await agency.signIn({ displayName: "Meena Iyer" });

  const response = await agency.postCorrection(
    agency.sent,
    agency.correctionFor(agency.sent, { date: "2026-11-21" }),
    colleague,
  );

  expect(response.statusCode).toBe(403);
  expect(response.json()).not.toHaveProperty("blockingBills");
});

test("whether someone may correct a bill is settled before whether it can be corrected", async () => {
  const agency = await start();
  const { customer, dispatch, cancel, signIn, correctionFor, postCorrection } = agency;
  const colleague = await signIn({ displayName: "Meena Iyer" });
  const sent = await dispatch(customer.id);
  await cancel(sent);

  const response = await postCorrection(sent, correctionFor(sent, six(agency)), colleague);

  expect(response.statusCode).toBe(403);
});

test("a correction that changes nothing keeps no version", async () => {
  const agency = await sendAndReceive();
  const { sent, correct, enter, shop } = agency;
  const opening = await enter(shop.id, [
    { gas: "Argon", quantity: 2 },
    { gas: "Argon", quantity: 2 },
  ]);

  for (const bill of [sent, opening]) {
    expect(await correct(bill, {})).toEqual(bill);
  }
});

// Which of two saves at once gets there first is left to chance, so each pair is
// sent several times over, on a customer of its own each time.
const TIMES = 5;

test.each([
  ["lowers its quantity", () => ({ number: "L", lines: "fewer" })],
  ["moves its date", () => ({ date: "2026-11-27" })],
  ["changes its customer", () => ({ customerId: "other" })],
] as const)(
  "a correction that %s and a challan's empties against the bill sent at once cannot both clear it",
  async (_case, changeFor) => {
    const agency = await start();
    const { admin, addParty, dispatch, dispatchFor, postBill, gas, asLines } = agency;
    const other = await addParty("customer", "Lotus Clinic");
    for (let time = 0; time < TIMES; time += 1) {
      const { id } = await addParty("customer", `Clinic ${time}`);
      const sent = await dispatch(id);
      const change: Record<string, unknown> = { ...changeFor() };
      if (change.lines) {
        change.lines = asLines([{ gas: "Medical oxygen", quantity: 3 }]);
        change.number = `L${time}`;
      }
      if (change.customerId) {
        change.customerId = other.id;
      }
      const correction = agency.correctionFor(sent, change);
      const payload = dispatchFor(id, {
        lines: [{ gasId: gas("Medical oxygen").id, filled: 0, empty: 4 }],
      });
      await agency.openConnections();

      const [corrected, returned] = await Promise.all([
        agency.postCorrection(sent, correction, admin),
        postBill(payload),
      ]);

      // Either the correction went first, and the empties cleared only what then
      // fitted, or the empties did and the bill stayed as it was.
      const changed = corrected.statusCode === 200;
      expect([corrected.statusCode, returned.statusCode]).toEqual(
        changed ? [200, 201] : [409, 201],
      );
      const bill = await agency.viewBill(sent.id);
      if (!changed) expect(bill.returns?.returned).toBe(4);
      expect(bill.returns?.pending).toBeGreaterThanOrEqual(0);
    }
  },
);

test("a correction and a match to the same bill sent at once cannot over-return it", async () => {
  const agency = await start();
  const { admin, addParty, dispatch, receive, unmatchedRow, against, asLines } = agency;
  for (let time = 0; time < TIMES; time += 1) {
    const { id } = await addParty("customer", `Clinic ${time}`);
    const returned = await receive(id, [], { unmatched: [unmatchedRow("Medical oxygen", 4)] });
    const sent = await dispatch(id);
    const correction = agency.correctionFor(sent, {
      lines: asLines([{ gas: "Medical oxygen", quantity: 3 }]),
    });
    await agency.openConnections();

    const [corrected, matched] = await Promise.all([
      agency.postCorrection(sent, correction, admin),
      agency.postMatch(returned, against(sent, "Medical oxygen", 4)),
    ]);

    expect([corrected.statusCode, matched.statusCode]).toEqual(
      corrected.statusCode === 200 ? [200, 409] : [409, 201],
    );
  }
});

test("two corrections that swap customers between two bills can be sent at once", async () => {
  const agency = await start();
  const { admin, addParty, dispatch, correctionFor, postCorrection } = agency;
  for (let time = 0; time < TIMES; time += 1) {
    const one = await addParty("customer", `Clinic ${time}`);
    const two = await addParty("customer", `Hospital ${time}`);
    const first = await dispatch(one.id);
    const second = await dispatch(two.id);
    await agency.openConnections();

    const responses = await Promise.all([
      postCorrection(first, correctionFor(first, { customerId: two.id }), admin),
      postCorrection(second, correctionFor(second, { customerId: one.id }), admin),
    ]);

    expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
  }
});

test("an earlier version saved when lines had a fill state reads as a gas and a quantity", async () => {
  const { customer, dispatch, correct, db, viewBill } = await start();
  const sent = await dispatch(customer.id);
  const corrected = await correct(sent, { notes: "Fixed." });
  const revision = await db.billRevision.findFirstOrThrow({ where: { billId: corrected.id } });
  const content = revision.content as { lines: object[] };
  await db.billRevision.update({
    where: { billId_version: { billId: revision.billId, version: revision.version } },
    data: {
      content: {
        ...content,
        lines: content.lines.map((line) => ({ ...line, fillState: "filled" })),
      },
    },
  });

  const [earlier] = (await viewBill(corrected.id)).earlierVersions;

  expect(earlier?.lines).toMatchObject([{ quantity: 5 }]);
  expect(Object.keys(earlier!.lines[0]!)).not.toContain("fillState");
});

test("a bill cannot be corrected to a customer of another company", async () => {
  const { admin, customer, addCompany, addParty, dispatch, receive, ...agency } = await start();
  const { against, correctionFor, postCorrection, viewBill } = agency;
  const clinic = await addParty("customer", "City Clinic", await addCompany("Deccan Gases"));
  const plain = await dispatch(customer.id, { date: "2026-11-21" });
  // Cancelling its returns first would not help, so that is not what is asked for.
  const matched = await dispatch(customer.id, { date: "2026-11-20" });
  await receive(customer.id, [against(matched, "Medical oxygen", 2)]);

  for (const { id } of [plain, matched]) {
    const before = await viewBill(id);

    const response = await postCorrection(
      before,
      correctionFor(before, { customerId: clinic.id, notes: "Wrong customer." }),
      admin,
    );

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      message:
        "City Clinic is a customer of another company, so this bill cannot be moved to it. " +
        "Cancel it and enter it again.",
    });
    expect(await viewBill(id)).toEqual(before);
  }
});

test("a bill of a second company can be corrected to another of its customers", async () => {
  const { addCompany, addParty, dispatch, correct } = await start();
  const deccan = await addCompany("Deccan Gases");
  const clinic = await addParty("customer", "City Clinic", deccan);
  const labs = await addParty("customer", "Zed Labs", deccan);

  const corrected = await correct(await dispatch(clinic.id), { customerId: labs.id });

  expect(corrected).toMatchObject({ company: deccan, to: { id: labs.id } });
});

test("a correction made from a page opened before another correction is refused", async () => {
  const { admin, customer, asLines, dispatch, correctionFor, postCorrection, viewBill } =
    await start();
  const opened = await dispatch(customer.id);
  const lines = asLines([{ gas: "Medical oxygen", quantity: 8 }]);
  const first = await postCorrection(
    opened,
    { ...correctionFor(opened, { lines }), correctionsSeen: 0 },
    admin,
  );
  expect(first.statusCode).toBe(200);

  const stale = await postCorrection(
    opened,
    { ...correctionFor(opened, { notes: "Gate 2" }), correctionsSeen: 0 },
    admin,
  );

  expect(stale.statusCode).toBe(409);
  const current = await viewBill(opened.id);
  expect(current).toMatchObject({ notes: null, lines: [{ quantity: 8 }] });

  // From the page as it is now, the same change is saved.
  const fresh = await postCorrection(
    opened,
    { ...correctionFor(current, { notes: "Gate 2" }), correctionsSeen: 1 },
    admin,
  );
  expect(fresh.json()).toMatchObject({ notes: "Gate 2", lines: [{ quantity: 8 }] });
});

test("of two corrections made from one page at the same moment, one is refused", async () => {
  const { admin, customer, dispatch, correctionFor, postCorrection, openConnections } =
    await start();
  const opened = await dispatch(customer.id);
  const correcting = (notes: string) =>
    postCorrection(opened, { ...correctionFor(opened, { notes }), correctionsSeen: 0 }, admin);
  await openConnections();

  const responses = await Promise.all([correcting("Gate 1"), correcting("Gate 2")]);

  expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 409]);
});
