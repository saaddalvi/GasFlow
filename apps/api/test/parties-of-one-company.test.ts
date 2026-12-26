import { partyListSchema, partyReportSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency with a second company, and the means to read each list of either's customers. */
async function start() {
  const agency = await startAgency();
  const { get } = agency;
  const deccan = await agency.addCompany("Deccan Gases");

  /** The party list, for a query such as "page=2". */
  async function partyList({ id }: { id: string }, query = "") {
    const response = await get(`/api/parties?companyId=${id}&${query}`);
    expect(response.statusCode).toBe(200);
    return partyListSchema.parse(response.json());
  }

  /** The party report, for a query such as "page=2". */
  async function partyReport({ id }: { id: string }, query = "") {
    const response = await get(`/api/reports/parties?companyId=${id}&${query}`);
    expect(response.statusCode).toBe(200);
    return partyReportSchema.parse(response.json());
  }

  return { ...agency, deccan, partyList, partyReport };
}

const names = (parties: { name: string }[]) => parties.map((party) => party.name);

test("each list of customers has only the asked company's", async () => {
  const agency = await start();
  const { company, deccan, addParty, partyList, partyReport, returnCustomers } = agency;
  await addParty("customer", "City Hospital");
  await addParty("customer", "City Clinic", deccan);
  await addParty("customer", "Ruby Clinic", deccan);

  for (const [asked, expected] of [
    [company, ["City Hospital"]],
    [deccan, ["City Clinic", "Ruby Clinic"]],
  ] as const) {
    const total = expected.length;
    const list = await partyList(asked);
    const report = await partyReport(asked);
    const picker = await returnCustomers("", asked);
    expect([names(list.parties), list.total]).toEqual([expected, total]);
    expect([names(report.parties), report.total]).toEqual([expected, total]);
    expect([names(picker.customers), picker.total]).toEqual([expected, total]);
  }
});

test("a search finds only the asked company's customers", async () => {
  const { deccan, addParty, partyList, partyReport, returnCustomers } = await start();
  await addParty("customer", "City Hospital");
  await addParty("customer", "City Clinic", deccan);

  expect(names((await partyList(deccan, "search=city")).parties)).toEqual(["City Clinic"]);
  expect(names((await partyReport(deccan, "search=city")).parties)).toEqual(["City Clinic"]);
  expect(names((await returnCustomers("search=city", deccan)).customers)).toEqual(["City Clinic"]);
});

test("another company's customers fill no page of a list", async () => {
  const { company, deccan, addParty, partyList, partyReport, returnCustomers } = await start();
  await addParty("customer", "Aarogya Clinic", deccan);
  for (let count = 1; count <= 51; count += 1) {
    await addParty("customer", `Customer ${String(count).padStart(2, "0")}`);
  }
  const lastPage = { total: 51, page: 2 };

  expect(await partyList(company, "page=2")).toMatchObject({
    ...lastPage,
    parties: [{ name: "Customer 51" }],
  });
  expect(await partyReport(company, "page=2")).toMatchObject({
    ...lastPage,
    parties: [{ name: "Customer 51" }],
  });
  expect(await returnCustomers("page=2")).toMatchObject({
    ...lastPage,
    customers: [{ name: "Customer 51" }],
  });
});

test("the party report's summary counts only the asked company", async () => {
  const { company, deccan, addParty, dispatch, receive, unmatchedRow, partyReport } = await start();
  const hospital = await addParty("customer", "City Hospital");
  const clinic = await addParty("customer", "Ruby Clinic", deccan);
  const labs = await addParty("customer", "Zed Labs", deccan);
  await dispatch(hospital.id);
  await dispatch(clinic.id, { lines: [unmatchedRow("Argon", 9)] });
  await receive(labs.id, [], { unmatched: [unmatchedRow("Nitrogen", 2)] });

  expect((await partyReport(company)).summary).toEqual({
    active: { customer: 1 },
    withCustomers: 5,
    belowZero: 0,
  });
  expect((await partyReport(deccan)).summary).toEqual({
    active: { customer: 2 },
    withCustomers: 7,
    belowZero: 1,
  });
});

const LISTS = ["/api/parties", "/api/reports/parties", "/api/returns/customers"];

test.each(LISTS)("%s is refused without a company", async (url) => {
  const { get } = await start();

  for (const query of ["", "?companyId=", "?companyId=not-an-id"]) {
    const response = await get(`${url}${query}`);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: "Choose a company." });
  }
});

test.each(LISTS)("%s finds no such company when the id is unknown", async (url) => {
  const { get } = await start();

  const response = await get(`${url}?companyId=0b8f2c6e-1f4a-4d0b-9c55-999999999999`);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toMatchObject({ message: "There is no such company." });
});
