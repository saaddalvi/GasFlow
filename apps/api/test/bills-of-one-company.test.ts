import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency with a second company, and a customer in each. */
async function start() {
  const agency = await startAgency();
  const deccan = await agency.addCompany("Deccan Gases");
  const hospital = await agency.addParty("customer", "City Hospital");
  const clinic = await agency.addParty("customer", "City Clinic", deccan);

  /** Enters each kind of shop bill, one of them cancelled, and gives their ids. */
  async function enterShopBills() {
    const { shop, admin, enter, postBill, addCylindersFor, writeOffFor, cancel } = agency;
    const opening = await enter(shop.id, [{ gas: "Medical oxygen", quantity: 100 }]);
    const added = (await postBill(addCylindersFor(), admin)).json<{ id: string }>();
    const writtenOff = (await postBill(writeOffFor(), admin)).json<{ id: string }>();
    await cancel(added);
    return [opening.id, added.id, writtenOff.id];
  }

  return { ...agency, deccan, hospital, clinic, enterShopBills };
}

const ids = (bills: { id: string }[]) => bills.map((bill) => bill.id).sort();

test("the bill list has only the asked company's bills, of every kind and status", async () => {
  const agency = await start();
  const { company, deccan, hospital, clinic, enter, dispatch, cancel, bills } = agency;
  const { receiveBeforeChallans, against, customerWriteOff } = agency;
  /** One of each kind of bill that names the customer, and a cancelled one. */
  async function enterBills({ id }: { id: string }) {
    const opening = await enter(id, [{ gas: "Argon", quantity: 3 }]);
    const sent = await dispatch(id);
    const returned = await receiveBeforeChallans(id, [against(sent, "Medical oxygen", 1)]);
    const writtenOff = await customerWriteOff(id, sent, "Medical oxygen", 1);
    const wrong = await cancel(await dispatch(id));
    return [opening, sent, returned, writtenOff, wrong];
  }
  const first = await enterBills(hospital);
  const second = await enterBills(clinic);

  for (const [asked, expected] of [
    [company, first],
    [deccan, second],
  ] as const) {
    const list = await bills("", asked);
    expect(ids(list.bills)).toEqual(ids(expected));
    expect(list.total).toBe(5);
  }
});

test("every company's list has every shop bill, cancelled ones too", async () => {
  const { company, deccan, enterShopBills, bills } = await start();
  const shopBills = await enterShopBills();

  for (const asked of [company, deccan]) {
    const list = await bills("", asked);
    expect(ids(list.bills)).toEqual([...shopBills].sort());
    expect(list.total).toBe(3);
  }
});

test("another company's bills fill no page of the list", async () => {
  const { hospital, clinic, dispatch, bills } = await start();
  await dispatch(hospital.id, { number: "oldest", date: "2026-11-19" });
  for (let count = 1; count <= 50; count += 1) {
    await dispatch(hospital.id, { number: `H-${count}`, date: "2026-11-20" });
  }
  // The newest, so it would come first.
  await dispatch(clinic.id, { number: "C-1", date: "2026-11-26" });

  const first = await bills();
  const second = await bills("page=2");

  expect(first.total).toBe(51);
  expect(first.bills).toHaveLength(50);
  expect(first.bills.map((bill) => bill.number)).not.toContain("C-1");
  expect(second).toMatchObject({ total: 51, bills: [{ number: "oldest" }] });
});

test("narrowing the list to a party, or by its name, leaves shop bills out", async () => {
  const { shop, hospital, clinic, dispatch, enterShopBills, bills } = await start();
  await enterShopBills();
  const sent = await dispatch(hospital.id);
  await dispatch(clinic.id);

  expect(ids((await bills("party=city")).bills)).toEqual([sent.id]);
  expect(ids((await bills(`partyId=${hospital.id}`)).bills)).toEqual([sent.id]);
  expect((await bills(`party=${encodeURIComponent(shop.name)}`)).total).toBe(0);
  // Another company's customer has no bills here.
  expect((await bills(`partyId=${clinic.id}`)).total).toBe(0);
});

test("every other filter works within the company", async () => {
  const agency = await start();
  const { deccan, hospital, clinic, dispatch, cancel, bills } = agency;
  const { receiveBeforeChallans, against } = agency;
  /** The same bills for either customer, which every filter below finds one of. */
  async function enterBills({ id }: { id: string }) {
    const sent = await dispatch(id, { number: "88", date: "2026-11-20" });
    const slipped = await receiveBeforeChallans(id, [against(sent, "Medical oxygen", 1)], {
      slipNumber: "SL-4",
    });
    const wrong = await cancel(await dispatch(id, { number: "89", date: "2026-11-25" }));
    return { sent, slipped, wrong };
  }
  const { sent, slipped, wrong } = await enterBills(hospital);
  await enterBills(clinic);

  for (const [query, expected] of [
    ["number=88", [sent]],
    ["slipNumber=sl-4", [slipped]],
    ["type=return_from_customer", [slipped]],
    ["from=2026-11-20&to=2026-11-20", [sent]],
    ["enteredOn=2026-11-26", [sent, slipped, wrong]],
    ["status=cancelled", [wrong]],
    ["pending=true", [sent]],
  ] as const) {
    const list = await bills(query);
    expect([query, ids(list.bills), list.total]).toEqual([
      query,
      ids([...expected]),
      expected.length,
    ]);
  }
  expect((await bills("number=88", deccan)).total).toBe(1);
});

test("two companies can use one challan number, and each list finds only its own", async () => {
  const { company, deccan, hospital, clinic, dispatch, bills } = await start();
  const first = await dispatch(hospital.id, { number: "1234" });
  const second = await dispatch(clinic.id, { number: "1234" });

  expect((await bills("number=1234", company)).bills).toMatchObject([{ id: first.id }]);
  expect((await bills("number=1234", deccan)).bills).toMatchObject([{ id: second.id }]);
});

test("each bill listed carries its company, or none if it is a shop bill", async () => {
  const { deccan, clinic, dispatch, enterShopBills, get } = await start();
  const shopBills = await enterShopBills();
  const sent = await dispatch(clinic.id);

  // As sent, since reading it with the schema would leave out anything extra.
  const { bills } = (await get(`/api/bills?companyId=${deccan.id}`)).json<{
    bills: { id: string; company: object | null }[];
  }>();

  expect(bills).toHaveLength(4);
  for (const { id, company, ...rest } of bills) {
    expect(company).toEqual(shopBills.includes(id) ? null : deccan);
    expect(JSON.stringify(rest)).not.toContain(deccan.id);
  }
  expect(bills.map((bill) => bill.id)).toContain(sent.id);
});

const LISTS = ["/api/bills", "/api/opening-stock", "/api/opening-stock/parties"];

test.each(LISTS)("%s is refused without a company", async (url) => {
  const { get, admin } = await start();

  for (const query of ["", "?companyId=", "?companyId=not-an-id"]) {
    const response = await get(`${url}${query}`, admin);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: "Choose a company." });
  }
});

test.each(LISTS)("%s finds no such company when the id is unknown", async (url) => {
  const { get, admin } = await start();

  const response = await get(`${url}?companyId=0b8f2c6e-1f4a-4d0b-9c55-999999999999`, admin);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toMatchObject({ message: "There is no such company." });
});
