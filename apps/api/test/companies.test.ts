import { companyListSchema, companySchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** An agency, with the company requests that only an admin may make. */
async function start() {
  const agency = await startAgency();
  const { app, admin, get } = agency;

  /** The companies as any staff member sees them. */
  async function companies() {
    const response = await get("/api/companies");
    expect(response.statusCode).toBe(200);
    return companyListSchema.parse(response.json()).companies;
  }

  /** Asks to add a company, as the admin unless told otherwise. */
  const postCompany = (payload: object, { headers } = admin) =>
    app.inject({ method: "POST", url: "/api/companies", headers, payload });

  /** Asks to rename a company, as the admin unless told otherwise. */
  const renameCompany = (companyId: string, payload: object, { headers } = admin) =>
    app.inject({ method: "PATCH", url: `/api/companies/${companyId}`, headers, payload });

  /** Asks to delete a company, as the admin unless told otherwise. */
  const deleteCompany = (companyId: string, { headers } = admin) =>
    app.inject({ method: "DELETE", url: `/api/companies/${companyId}`, headers });

  return { ...agency, companies, postCompany, renameCompany, deleteCompany };
}

const NAME_TAKEN = "There is already a company with that name.";
const NO_SUCH_COMPANY = "There is no such company.";
const NOT_COMPANIES = ["0b8f2c6e-1f4a-4d0b-9c55-999999999999", "not-an-id"];

test("staff start with one company, Company A, with no parties", async () => {
  const { companies } = await start();

  const [first, ...others] = await companies();

  expect(first).toEqual({ id: first!.id, name: "Company A", parties: 0 });
  expect(others).toEqual([]);
});

test("companies are listed by name, with how many parties each has, inactive ones too", async () => {
  const { company, companies, addCompany, addParty, deactivate } = await start();
  const zenith = await addCompany("Zenith Gases");
  const deccan = await addCompany("deccan Gases");
  await addParty("customer", "City Hospital");
  await addParty("customer", "Ruby Clinic", deccan);
  await deactivate(await addParty("customer", "Apollo", deccan));

  expect(await companies()).toEqual([
    { ...company, parties: 1 },
    { ...deccan, parties: 2 },
    { ...zenith, parties: 0 },
  ]);
});

test("an admin adds a company", async () => {
  const { postCompany, companies } = await start();

  const response = await postCompany({ name: "  Deccan Gases " });

  expect(response.statusCode).toBe(201);
  const added = companySchema.parse(response.json());
  expect(response.json()).toEqual({ id: added.id, name: "Deccan Gases" });
  expect(await companies()).toContainEqual({ ...added, parties: 0 });
});

test.each(["Deccan Gases", "COMPANY A"])("an admin renames a company to %s", async (name) => {
  const { company, renameCompany, companies } = await start();

  const response = await renameCompany(company.id, { name });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ id: company.id, name });
  expect(await companies()).toEqual([{ id: company.id, name, parties: 0 }]);
});

test.each([
  ["no name", {}, 400, "Enter the company's name."],
  ["a blank name", { name: "  " }, 400, "Enter the company's name."],
  ["a name too long", { name: "a".repeat(101) }, 400, "Use a name of at most 100 characters."],
  ["another's name", { name: "Company A" }, 409, NAME_TAKEN],
  ["another's name in other capitals", { name: " company a " }, 409, NAME_TAKEN],
])("a company given %s is refused", async (_case, payload, status, message) => {
  const { addCompany, postCompany, renameCompany, companies } = await start();
  const deccan = await addCompany("Deccan Gases");
  const before = await companies();

  const added = await postCompany(payload);
  const renamed = await renameCompany(deccan.id, payload);

  for (const response of [added, renamed]) {
    expect(response.statusCode).toBe(status);
    expect(response.json()).toMatchObject({ message });
  }
  expect(await companies()).toEqual(before);
});

test("staff are refused adding, renaming and deleting a company", async () => {
  const { staff, addCompany, postCompany, renameCompany, deleteCompany, companies } = await start();
  const deccan = await addCompany("Deccan Gases");
  const before = await companies();

  const responses = [
    await postCompany({ name: "Zenith Gases" }, staff),
    await renameCompany(deccan.id, { name: "Zenith Gases" }, staff),
    await deleteCompany(deccan.id, staff),
  ];

  expect(responses.map((response) => response.statusCode)).toEqual([403, 403, 403]);
  expect(await companies()).toEqual(before);
});

test("an admin deletes a company with no parties", async () => {
  const { company, addCompany, deleteCompany, companies } = await start();
  const deccan = await addCompany("Deccan Gases");

  // The first company is no different from any other.
  const response = await deleteCompany(company.id);

  expect(response.statusCode).toBe(204);
  expect(await companies()).toEqual([{ ...deccan, parties: 0 }]);
});

test.each([
  ["an active party", true],
  ["only an inactive party", false],
])("a company with %s cannot be deleted", async (_case, active) => {
  const { addCompany, addParty, deactivate, deleteCompany, companies } = await start();
  const deccan = await addCompany("Deccan Gases");
  const party = await addParty("customer", "City Hospital", deccan);
  if (!active) await deactivate(party);

  const response = await deleteCompany(deccan.id);

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message: "Deccan Gases has parties, so it cannot be deleted.",
  });
  expect(await companies()).toContainEqual({ ...deccan, parties: 1 });
});

test("the last company cannot be deleted", async () => {
  const { company, deleteCompany, companies } = await start();

  const response = await deleteCompany(company.id);

  expect(response.statusCode).toBe(409);
  expect(response.json()).toMatchObject({
    message: "Company A is the only company, so it cannot be deleted.",
  });
  expect(await companies()).toHaveLength(1);
});

test("the last two companies cannot both be deleted at once", async () => {
  const { company, addCompany, deleteCompany, companies, openConnections } = await start();
  const deccan = await addCompany("Deccan Gases");
  await openConnections();

  const responses = await Promise.all([deleteCompany(company.id), deleteCompany(deccan.id)]);

  expect(responses.map((response) => response.statusCode).sort()).toEqual([204, 409]);
  expect(await companies()).toHaveLength(1);
});

test.each(NOT_COMPANIES)(
  "%s, which is no company, cannot be renamed or deleted",
  async (companyId) => {
    const { renameCompany, deleteCompany } = await start();

    const renamed = await renameCompany(companyId, { name: "Deccan Gases" });
    const deleted = await deleteCompany(companyId);

    for (const response of [renamed, deleted]) {
      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ message: NO_SUCH_COMPANY });
    }
  },
);

test("a party joins the company named, and says which it is", async () => {
  const { addCompany, addParty, get } = await start();
  const deccan = await addCompany("Deccan Gases");

  const party = await addParty("customer", "City Hospital", deccan);

  expect(party.company).toEqual(deccan);
  const [viewed, listed, reported] = [
    (await get(`/api/parties/${party.id}`)).json<object>(),
    (await get(`/api/parties?companyId=${deccan.id}`)).json<{ parties: object[] }>().parties[0],
    (await get(`/api/reports/parties?companyId=${deccan.id}`)).json<{ parties: object[] }>()
      .parties[0],
  ];
  for (const shown of [viewed, listed, reported]) {
    expect(shown).toMatchObject({ name: "City Hospital", company: deccan });
  }
});

test("a party added as its company is deleted leaves neither without the other", async () => {
  const { app, staff, addCompany, deleteCompany, companies, get, openConnections } = await start();

  const saved: string[] = [];
  for (let round = 1; round <= 5; round++) {
    const deccan = await addCompany(`Deccan Gases ${round}`);
    await openConnections();

    const [added, deleted] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/api/parties",
        headers: staff.headers,
        payload: { companyId: deccan.id, name: `Customer ${round}` },
      }),
      deleteCompany(deccan.id),
    ]);

    expect([
      [201, 409],
      [404, 204],
    ]).toContainEqual([added.statusCode, deleted.statusCode]);
    if (added.statusCode === 201) saved.push(added.json<{ id: string }>().id);
  }

  // Whatever was added still has its company.
  const kept = (await companies()).map(({ id, name }) => ({ id, name }));
  for (const id of saved) {
    const { company } = (await get(`/api/parties/${id}`)).json<{ company: object }>();
    expect(kept).toContainEqual(company);
  }
});

test("a customer's bill carries their company, at the top level only", async () => {
  const agency = await start();
  const { addCompany, addParty, enter, dispatch, correct, get } = agency;
  const { receive, unmatchedRow, customerWriteOff } = agency;
  const deccan = await addCompany("Deccan Gases");
  const customer = await addParty("customer", "City Hospital", deccan);
  const opening = await enter(customer.id, [{ gas: "Argon", quantity: 3 }]);
  const sent = await correct(await dispatch(customer.id), { notes: "Fixed." });
  const returned = await receive(customer.id, [unmatchedRow("Medical oxygen", 2)]);
  const writtenOff = await customerWriteOff(customer.id, sent, "Medical oxygen", 1);

  for (const { id } of [opening, sent, returned, writtenOff]) {
    // As sent, since reading it with the schema would leave out anything extra.
    const { company, ...rest } = (await get(`/api/bills/${id}`)).json<{ company: object }>();
    expect(company).toEqual(deccan);
    expect(JSON.stringify(rest)).not.toContain(deccan.id);
  }
});

test("a shop bill carries no company", async () => {
  const { shop, admin, enter, postBill, addCylindersFor, writeOffFor, get } = await start();
  const opening = await enter(shop.id, [{ gas: "Medical oxygen", quantity: 10 }]);
  const added = (await postBill(addCylindersFor(), admin)).json<{ id: string }>();
  const writtenOff = (await postBill(writeOffFor(), admin)).json<{ id: string }>();

  for (const { id } of [opening, added, writtenOff]) {
    expect((await get(`/api/bills/${id}`)).json()).toMatchObject({ id, company: null });
  }
});

test("a bill corrected before there were companies still opens, with its earlier versions", async () => {
  const { db, company, addParty, dispatch, correct, get } = await start();
  const customer = await addParty("customer", "City Hospital");
  const sent = await dispatch(customer.id, { number: "88" });
  const corrected = await correct(sent, { number: "89" });
  // A version as it was kept then.
  const [line] = sent.lines;
  await db.billRevision.update({
    where: { billId_version: { billId: corrected.id, version: 1 } },
    data: {
      content: {
        number: "88",
        date: "2026-11-26",
        from: { id: sent.from!.id, name: "GasFlow", type: "shop" },
        to: { id: customer.id, name: "City Hospital", type: "customer" },
        notes: null,
        writeOffReason: null,
        lines: [{ id: line!.id, gas: line!.gas, quantity: 5 }],
        emptiesReturned: [],
      },
    },
  });

  const response = await get(`/api/bills/${corrected.id}`);

  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
    number: "89",
    company,
    earlierVersions: [{ number: "88", to: { name: "City Hospital" }, lines: [{ quantity: 5 }] }],
  });
});
