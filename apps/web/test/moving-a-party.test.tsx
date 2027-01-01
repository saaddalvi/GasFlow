// @vitest-environment jsdom
import type { Company, Party } from "@gasflow/shared";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import EditPartyPage from "@/app/(app)/parties/[partyId]/edit/page";
import { saveParty } from "@/app/(app)/parties/actions";
import { CurrentCompanyProvider } from "@/components/current-company";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { answerApi } from "./support/api";

// The real edit page and form, over an API that is stood in for.

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/parties/p/edit",
  notFound: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: Object.assign(() => Promise.resolve({ getToken: () => Promise.resolve("token") }), {
    protect: () => Promise.resolve(),
  }),
}));
vi.mock("@/app/(app)/company-actions", () => ({
  chooseCompany: vi.fn(() => Promise.resolve()),
  rememberCompany: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/app/(app)/parties/actions", () => ({
  addParty: vi.fn(),
  saveParty: vi.fn(() => Promise.resolve({ error: "No." })),
}));

const A = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases" };
const B = { id: "22222222-2222-4222-8222-222222222222", name: "Bharat Gases" };
const C = { id: "33333333-3333-4333-8333-333333333333", name: "Chetak Gases" };

const mehta: Party = {
  id: "55555555-5555-4555-8555-555555555555",
  type: "customer",
  name: "Mehta Hospital",
  abbreviation: "MH",
  mobile: null,
  contactPerson: null,
  address: null,
  notes: null,
  company: B,
  active: true,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

interface Answers {
  /** Null when they cannot be loaded. */
  companies: Company[] | null;
  /** How many bills name the party. Null when that cannot be loaded. */
  bills: number | null;
  /** The companies as the top bar loaded them, if that was a while ago. */
  inTopBar?: Company[];
  /** Who already has the name, in the company it is asked about. */
  sameName?: Party[];
}

async function page({ companies, bills, inTopBar, sameName = [] }: Answers) {
  const asked = answerApi({
    [`/api/parties/${mehta.id}`]: mehta,
    "/api/companies": companies && {
      companies: companies.map((company) => ({ ...company, parties: 1 })),
    },
    "/api/bills": bills !== null && { bills: [], total: bills, page: 1, pageSize: 50 },
    "/parties/named": { parties: sameName, total: sameName.length, page: 1, pageSize: 50 },
  });
  const edit = await EditPartyPage({ params: Promise.resolve({ partyId: mehta.id }) });
  return {
    asked,
    page: (
      <CurrentCompanyProvider initial={B} companies={inTopBar ?? companies}>
        <UnsavedEntriesProvider>{edit}</UnsavedEntriesProvider>
      </CurrentCompanyProvider>
    ),
  };
}

/** Opens the edit page. Gives what it asked the API, and the means to load it again. */
async function open(answers: Answers) {
  const first = await page(answers);
  const { rerender } = render(first.page);
  return {
    asked: first.asked,
    reload: async (answers: Answers) => rerender((await page(answers)).page),
  };
}

const companyField = () => screen.queryByLabelText<HTMLSelectElement>(/^Company/);
const save = () => userEvent.click(screen.getByRole("button", { name: "Save changes" }));

describe("a party that no bill names", () => {
  test("offers every company, with its own chosen", async () => {
    await open({ companies: [A, B, C], bills: 0 });
    expect([...companyField()!.options].map(({ text }) => text)).toEqual([
      "Anand Gases",
      "Bharat Gases",
      "Chetak Gases",
    ]);
    expect(companyField()!.value).toBe(B.id);
  });

  test("moves to the company chosen", async () => {
    await open({ companies: [A, B], bills: 0 });
    await userEvent.selectOptions(companyField()!, A.id);
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { companyId: A.id });
  });

  test("names no company when only something else was changed", async () => {
    await open({ companies: [A, B], bills: 0 });
    await userEvent.type(screen.getByLabelText(/^Mobile/), "98200");
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { mobile: "98200" });
  });

  test("stays put, not moved elsewhere, if the company chosen is deleted meanwhile", async () => {
    const { reload } = await open({ companies: [A, B, C], bills: 0 });
    await userEvent.selectOptions(companyField()!, C.id);
    await reload({ companies: [A, B], bills: 0 });
    expect(companyField()!.value).toBe(B.id);
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, {});
  });
});

describe("a name that someone in the company moved to has", () => {
  const namesake = { ...mehta, id: "66666666-6666-4666-8666-666666666666", company: A };

  test("has to be said to be another customer's first", async () => {
    const { asked } = await open({ companies: [A, B], bills: 0, sameName: [namesake] });
    await userEvent.selectOptions(companyField()!, A.id);
    await userEvent.click(await screen.findByLabelText("This is a different customer"));
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { companyId: A.id });
    const query = new URLSearchParams(
      asked.find((path) => path.startsWith("/parties/named?"))?.split("?")[1],
    );
    expect(Object.fromEntries(query)).toEqual({ companyId: A.id, named: mehta.name });
  });

  test("holds back a move sent before the names were looked up", async () => {
    await open({ companies: [A, B], bills: 0, sameName: [namesake] });
    await userEvent.selectOptions(companyField()!, A.id);
    await save();
    expect((await screen.findByRole("alert")).textContent).toMatch(/already has this name/);
    expect(saveParty).not.toHaveBeenCalled();
  });

  test("is not asked about while the customer stays", async () => {
    const { asked } = await open({ companies: [A, B], bills: 0, sameName: [namesake] });
    await userEvent.type(screen.getByLabelText(/^Mobile/), "98200");
    await save();
    expect(saveParty).toHaveBeenCalledOnce();
    expect(asked.some((path) => path.startsWith("/parties/named"))).toBe(false);
  });
});

test("keeps the company chosen when the companies can't be loaded again", async () => {
  const { reload } = await open({ companies: [A, B], bills: 0 });
  await userEvent.selectOptions(companyField()!, A.id);
  await reload({ companies: null, bills: 0 });
  expect(companyField()?.value).toBe(A.id);
  await save();
  expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { companyId: A.id });
});

describe("a party that a bill names", () => {
  test("says why it can't be moved, and offers no company", async () => {
    await open({ companies: [A, B], bills: 1 });
    expect(companyField()).toBeNull();
    expect(screen.getByText(/can’t be moved.*because a bill names it/)).toBeTruthy();
  });

  test("counts cancelled bills too", async () => {
    const { asked } = await open({ companies: [A, B], bills: 1 });
    const query = new URLSearchParams(
      asked.find((path) => path.startsWith("/api/bills?"))?.split("?")[1],
    );
    expect(query.get("partyId")).toBe(mehta.id);
    expect(query.get("companyId")).toBe(B.id);
    expect(query.get("status") ?? "").toBe("");
  });

  test("can still be changed in other ways", async () => {
    await open({ companies: [A, B], bills: 1 });
    await userEvent.type(screen.getByLabelText(/^Mobile/), "98200");
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { mobile: "98200" });
  });

  test("keeps what was typed when the bill comes while the form is open", async () => {
    const { reload } = await open({ companies: [A, B], bills: 0 });
    await userEvent.selectOptions(companyField()!, A.id);
    await userEvent.type(screen.getByLabelText(/^Mobile/), "98200");
    await reload({ companies: [A, B], bills: 1 });
    expect(companyField()).toBeNull();
    await save();
    expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { mobile: "98200" });
  });
});

test("offers no move, and says so, when the party's bills can't be loaded", async () => {
  await open({ companies: [A, B], bills: null });
  expect(companyField()).toBeNull();
  expect(screen.getByText(/could not be checked/)).toBeTruthy();
});

test.each([
  ["there is one company", [B]],
  ["the companies can't be loaded", null],
])("shows nothing about companies when %s", async (_case, companies) => {
  await open({ companies, bills: 0 });
  expect(screen.queryByText(/compan/i)).toBeNull();
  await userEvent.type(screen.getByLabelText(/^Mobile/), "98200");
  await save();
  expect(saveParty).toHaveBeenCalledExactlyOnceWith(mehta.id, { mobile: "98200" });
});

test.each([
  ["added", [A, B], [B]],
  ["deleted", [B], [A, B]],
])("loads the top bar again when a company was %s since", async (_case, companies, inTopBar) => {
  await open({ companies, bills: 0, inTopBar });
  expect(router.refresh).toHaveBeenCalledOnce();
});
