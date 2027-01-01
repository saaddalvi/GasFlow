// @vitest-environment jsdom
import type { Bill } from "@gasflow/shared";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CorrectionForm } from "@/app/(app)/bills/[billId]/correct/correction-form";
import { CylindersForm } from "@/app/(app)/bills/add-or-write-off/cylinders-form";
import { BillForm } from "@/app/(app)/bills/new/bill-form";
import { CurrentCompanyProvider } from "@/components/current-company";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { installDialogs } from "./support/dialogs";

// What the real forms and Server Functions send the API. Only Next.js, Clerk and the
// API are stood in for.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/bills/new",
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: () => Promise.resolve({ getToken: () => Promise.resolve("token") }),
}));

const company = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases" };
const oxygen = { id: "33333333-3333-4333-8333-333333333333", name: "Oxygen", active: true };
const choices = { startDate: "2026-12-01", today: "2026-12-26", gases: [oxygen] };
const mehta = {
  id: "55555555-5555-4555-8555-555555555555",
  type: "customer" as const,
  name: "Mehta Hospital",
  abbreviation: "MH",
  mobile: null,
  contactPerson: null,
  address: null,
  notes: null,
  company,
  active: true,
};
const staff = { id: "77777777-7777-4777-8777-777777777777", displayName: "Asha" };
const dispatched: Bill = {
  id: "88888888-8888-4888-8888-888888888888",
  type: "dispatch",
  number: "88",
  date: "2026-12-20",
  from: null,
  to: { id: mehta.id, name: mehta.name, type: "customer" },
  writeOffReason: null,
  notes: null,
  lines: [{ id: "99999999-9999-4999-8999-999999999999", gas: oxygen, quantity: 5 }],
  company,
  slipNumber: null,
  status: "posted",
  cancellation: null,
  lastCorrection: null,
  earlierVersions: [],
  enteredBy: staff,
  enteredAt: "2026-12-20T06:00:00.000Z",
  returns: null,
  empties: null,
  challan: null,
};

let user: UserEvent;
/** The body of each change sent to the API, none of which is ever answered well. */
let sent: Record<string, unknown>[];

beforeEach(() => {
  installDialogs();
  Element.prototype.scrollIntoView = () => {};
  user = userEvent.setup();
  sent = [];
  vi.stubEnv("API_URL", "http://api.test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: unknown, init?: RequestInit) => {
      if (typeof init?.body !== "string") {
        // The customer picker's lookup.
        return Promise.resolve(
          Response.json({ parties: [mehta], total: 1, page: 1, pageSize: 50 }),
        );
      }
      sent.push(JSON.parse(init.body) as Record<string, unknown>);
      return Promise.resolve(new Response(null, { status: 500 }));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const page = (form: React.ReactNode) => (
  <CurrentCompanyProvider companies={[company]} initial={company}>
    <UnsavedEntriesProvider>{form}</UnsavedEntriesProvider>
  </CurrentCompanyProvider>
);

/** Presses the button, and waits for the save to fail. */
async function save(name: string, count: number) {
  await user.click(await screen.findByRole("button", { name }));
  await screen.findByRole("alert");
  await vi.waitFor(() => expect(sent).toHaveLength(count));
}

const UUID = /^[0-9a-f-]{36}$/;

test("a new bill saved again after a failure carries the same submission id", async () => {
  render(page(<BillForm companyId={company.id} choices={choices} />));
  await user.type(screen.getByLabelText(/^Challan No/), "88");
  await user.click(screen.getByRole("combobox", { name: /^Customer/ }));
  await user.click(await screen.findByRole("option", { name: /Mehta/ }));
  await user.selectOptions(screen.getByLabelText(/^Gas/), oxygen.id);
  await user.type(screen.getByLabelText(/^Filled/), "5");

  await save("Save bill", 1);
  await save("Save bill", 2);

  expect(sent[0]!.submissionId).toMatch(UUID);
  expect(sent[1]).toEqual(sent[0]);
});

test("each form opened has a submission id of its own", async () => {
  for (const count of [1, 2]) {
    render(page(<CylindersForm companyId={company.id} choices={choices} />));
    await user.selectOptions(screen.getByLabelText(/^Gas/), oxygen.id);
    await user.type(screen.getByLabelText(/^Quantity/), "5");
    await save("Save bill", count);
    cleanup();
  }

  expect(sent[0]!.submissionId).toMatch(UUID);
  expect(sent[1]!.submissionId).toMatch(UUID);
  expect(sent[1]!.submissionId).not.toBe(sent[0]!.submissionId);
});

test.each<[string, Bill]>([
  ["a dispatch bill", dispatched],
  ["added cylinders", { ...dispatched, type: "add_cylinders", number: "ADD-1", company: null }],
  ["opening stock", { ...dispatched, type: "opening_stock", number: "OPN-1" }],
])(
  "a correction of %s says which version the form opened with, even once the page has a newer one",
  async (_name, bill) => {
    const form = (shown: Bill) =>
      page(<CorrectionForm correctable={{ bill: shown, choices }}>{null}</CorrectionForm>);
    const { rerender } = render(form(bill));
    await save("Save correction", 1);

    // The page loads again after every save, by when a colleague has corrected the bill.
    const { number, date, from, to, notes, writeOffReason, lines } = bill;
    const version = { number, date, from, to, notes, writeOffReason, lines, emptiesReturned: [] };
    rerender(
      form({
        ...bill,
        earlierVersions: [{ ...version, savedBy: staff, savedAt: bill.enteredAt }],
      }),
    );
    await save("Save correction", 2);

    expect(sent.map((body) => body.correctionsSeen)).toEqual([0, 0]);
  },
);
