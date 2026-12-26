import {
  balanceRegisterSchema,
  pendingReturnListSchema,
  type BalanceRegister,
} from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

// The tests' clock stands at noon on 26 November 2026 in India, and the records
// begin on 1 November unless a test sets them otherwise.

/** The agency with a second company, a customer in each, and the means to read either's reports. */
async function start(options?: Parameters<typeof startAgency>[0]) {
  const agency = await startAgency(options);
  const { get, company } = agency;
  const deccan = await agency.addCompany("Deccan Gases");
  const hospital = await agency.addParty("customer", "City Hospital");
  // First by name, so that it would come first in any list it leaked into.
  const clinic = await agency.addParty("customer", "Apex Clinic", deccan);

  /** One page of the pending returns, for a query such as "page=2". */
  async function pendingReturns(query = "", { id } = company) {
    const response = await get(`/api/reports/pending-returns?companyId=${id}&${query}`);
    expect(response.statusCode).toBe(200);
    return pendingReturnListSchema.parse(response.json());
  }

  /** The balance register, for a query such as "show=all". */
  async function register(query = "", { id } = company) {
    const response = await get(`/api/reports/party-balance?companyId=${id}&${query}`);
    expect(response.statusCode).toBe(200);
    return balanceRegisterSchema.parse(response.json());
  }

  return { ...agency, deccan, hospital, clinic, pendingReturns, register };
}

test("pending returns are only the asked company's, with their total", async () => {
  const { company, deccan, hospital, clinic, enter, dispatch, pendingReturns } = await start();
  const opening = await enter(hospital.id, [{ gas: "Argon", quantity: 3 }]);
  const sent = await dispatch(hospital.id);
  const other = await dispatch(clinic.id, { date: "2026-11-02" });

  for (const [asked, expected] of [
    [company, [opening, sent]],
    [deccan, [other]],
  ] as const) {
    const list = await pendingReturns("", asked);
    expect(list.rows.map((row) => row.bill.id)).toEqual(expected.map((bill) => bill.id));
    expect(list.total).toBe(expected.length);
  }
});

test("another company's pending returns fill no page of the list", async () => {
  const { hospital, clinic, dispatch, pendingReturns } = await start();
  // The longest out, so it would come first.
  await dispatch(clinic.id, { date: "2026-11-02" });
  for (let count = 1; count <= 50; count += 1) {
    await dispatch(hospital.id, { date: "2026-11-20" });
  }
  const newest = await dispatch(hospital.id, { date: "2026-11-25" });

  const first = await pendingReturns();
  const second = await pendingReturns("page=2");

  expect(first.total).toBe(51);
  expect(first.rows).toHaveLength(50);
  expect(second).toMatchObject({ total: 51, rows: [{ bill: { id: newest.id } }] });
});

test("unmatched returns are only the asked company's, with their total", async () => {
  const { company, deccan, hospital, clinic, receive, unmatchedRow, unmatchedList } = await start();
  const back = await receive(hospital.id, [], {
    unmatched: [unmatchedRow("Argon", 2), unmatchedRow("Nitrogen", 1)],
  });
  const other = await receive(clinic.id, [], {
    date: "2026-11-02",
    unmatched: [unmatchedRow("Argon", 9)],
  });

  for (const [asked, expected] of [
    [
      company,
      [
        [back.id, 2],
        [back.id, 1],
      ],
    ],
    [deccan, [[other.id, 9]]],
  ] as const) {
    const list = await unmatchedList("", asked);
    expect(list.rows.map((row) => [row.return.id, row.quantity])).toEqual(expected);
    expect(list.total).toBe(expected.length);
  }
});

test("another company's unmatched returns fill no page of the list", async () => {
  const { hospital, clinic, receive, unmatchedRow, unmatchedList } = await start();
  const unmatched = [unmatchedRow("Argon", 1)];
  // The oldest, so it would come first.
  await receive(clinic.id, [], { date: "2026-11-02", unmatched });
  for (let count = 1; count <= 50; count += 1) {
    await receive(hospital.id, [], { date: "2026-11-20", unmatched });
  }
  const newest = await receive(hospital.id, [], { date: "2026-11-25", unmatched });

  const first = await unmatchedList();
  const second = await unmatchedList("page=2");

  expect(first.total).toBe(51);
  expect(first.rows).toHaveLength(50);
  expect(second).toMatchObject({ total: 51, rows: [{ return: { id: newest.id } }] });
});

test("both lists narrow to one customer, who has nothing in another company", async () => {
  const agency = await start();
  const { company, deccan, hospital, clinic, addParty, dispatch, receive, unmatchedRow } = agency;
  const { pendingReturns, unmatchedList } = agency;
  const labs = await addParty("customer", "Zed Labs");
  for (const { id } of [hospital, labs, clinic]) {
    await receive(id, [], { unmatched: [unmatchedRow("Argon", 1)] });
    await dispatch(id);
  }

  for (const [customer, asked, total] of [
    [hospital, company, 1],
    [clinic, deccan, 1],
    [clinic, company, 0],
  ] as const) {
    const pending = await pendingReturns(`customerId=${customer.id}`, asked);
    const unmatched = await unmatchedList(`customerId=${customer.id}`, asked);
    for (const { rows, total: listed } of [pending, unmatched]) {
      expect(listed).toBe(total);
      expect(rows.map((row) => row.customer.id)).toEqual(total ? [customer.id] : []);
    }
  }
});

test("the balance register covers only the asked company, for any date and choice", async () => {
  const agency = await start();
  const { company, deccan, hospital, clinic, addParty, dispatch, receive, unmatchedRow } = agency;
  const { register } = agency;
  await addParty("customer", "Idle Works");
  await addParty("customer", "Idle Labs", deccan);
  await dispatch(hospital.id, { date: "2026-11-05" });
  await dispatch(clinic.id, { date: "2026-11-05", lines: [unmatchedRow("Argon", 9)] });
  // From the 10th, someone in each company holds fewer than none.
  const lake = await addParty("customer", "Lake Clinic");
  const ruby = await addParty("customer", "Ruby Clinic", deccan);
  const back = (gas: string, quantity: number) => ({
    date: "2026-11-10",
    unmatched: [unmatchedRow(gas, quantity)],
  });
  await receive(lake.id, [], back("Argon", 1));
  await receive(ruby.id, [], back("Argon", 4));

  /** Who is listed, with the figures over them. */
  const shown = ({ parties, summary, total }: BalanceRegister) => {
    expect(total).toBe(parties.length);
    return [parties.map((party) => party.name), summary.held, summary.belowZero];
  };
  const read = async (query: string) => [
    shown(await register(query, company)),
    shown(await register(query, deccan)),
  ];

  expect(await read("date=2026-11-09")).toEqual([
    [["City Hospital"], 5, 0],
    [["Apex Clinic"], 9, 0],
  ]);
  expect(await read("date=2026-11-10")).toEqual([
    [["City Hospital", "Lake Clinic"], 4, 1],
    [["Apex Clinic", "Ruby Clinic"], 5, 1],
  ]);
  expect(await read("show=below_zero")).toEqual([
    [["Lake Clinic"], -1, 1],
    [["Ruby Clinic"], -4, 1],
  ]);
  expect(await read("show=all")).toEqual([
    [["City Hospital", "Idle Works", "Lake Clinic"], 4, 1],
    [["Apex Clinic", "Idle Labs", "Ruby Clinic"], 5, 1],
  ]);
  expect(await read("show=all&search=clinic")).toEqual([
    [["Lake Clinic"], -1, 1],
    [["Apex Clinic", "Ruby Clinic"], 5, 1],
  ]);
});

test("one overdue limit marks what is overdue in every company", async () => {
  const { app, admin, company, deccan, hospital, clinic, dispatch, pendingReturns } = await start();
  // 6 days out.
  await dispatch(hospital.id, { date: "2026-11-20" });
  await dispatch(clinic.id, { date: "2026-11-20" });
  const overdue = async () => {
    const lists = [await pendingReturns("", company), await pendingReturns("", deccan)];
    return lists.map((list) => list.rows.map((row) => row.overdue));
  };

  expect(await overdue()).toEqual([[false], [false]]);
  const response = await app.inject({
    method: "PUT",
    url: "/api/overdue-limit",
    headers: admin.headers,
    payload: { days: 5 },
  });
  expect(response.statusCode).toBe(200);
  expect(await overdue()).toEqual([[true], [true]]);
});

test("an unmatched return cannot be matched to another company's bill", async () => {
  const { hospital, clinic, dispatch, receive, unmatchedRow, against, postMatch } = await start();
  const back = await receive(hospital.id, [], { unmatched: [unmatchedRow("Medical oxygen", 2)] });
  const own = await dispatch(hospital.id, { date: "2026-11-20" });
  const other = await dispatch(clinic.id, { date: "2026-11-20" });

  const refused = await postMatch(back, against(other, "Medical oxygen", 1));
  const matched = await postMatch(back, against(own, "Medical oxygen", 1));

  expect(refused.statusCode).toBe(409);
  expect(matched.statusCode).toBe(201);
});

const REPORTS = [
  "/api/reports/pending-returns",
  "/api/returns/unmatched",
  "/api/reports/party-balance",
  "/api/reports/stock",
  "/api/dashboard",
];

test.each(REPORTS)("%s is refused without a company", async (url) => {
  const { get } = await start();

  for (const query of ["", "?companyId=", "?companyId=not-an-id"]) {
    const response = await get(`${url}${query}`);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: "Choose a company." });
  }
});

test.each(REPORTS)("%s finds no such company when the id is unknown", async (url) => {
  // Before there is a start date, when a report has nothing to look up.
  const { get } = await start({ startDate: null });

  const response = await get(`${url}?companyId=0b8f2c6e-1f4a-4d0b-9c55-999999999999`);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toMatchObject({ message: "There is no such company." });
});
