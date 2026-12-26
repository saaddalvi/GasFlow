// @vitest-environment jsdom
import type { Company, ListedCompany } from "@gasflow/shared";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { notFound } from "next/navigation";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { addCompany, deleteCompany, renameCompany } from "@/app/(app)/companies/actions";
import CompaniesPage from "@/app/(app)/companies/page";
import { CurrentCompanyProvider } from "@/components/current-company";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { answerApi } from "./support/api";
import { installDialogs } from "./support/dialogs";

// The real page, over an API that is stood in for.

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  notFound: vi.fn(() => {
    throw new Error("not found");
  }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: Object.assign(() => Promise.resolve({ getToken: () => Promise.resolve("token") }), {
    protect: () => Promise.resolve(),
  }),
}));
vi.mock("@/app/(app)/company-actions", () => ({
  chooseCompany: vi.fn(),
  rememberCompany: vi.fn(),
}));
vi.mock("@/app/(app)/companies/actions", () => ({
  addCompany: vi.fn(() => Promise.resolve({})),
  renameCompany: vi.fn(() => Promise.resolve({})),
  deleteCompany: vi.fn(() => Promise.resolve({})),
}));

const A = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases", parties: 2 };
const B = { id: "22222222-2222-4222-8222-222222222222", name: "Bharat Gases", parties: 1 };
const C = { id: "33333333-3333-4333-8333-333333333333", name: "Chetak Gases", parties: 0 };

const NAME_TAKEN = { error: "There is already a company with that name." };

beforeEach(installDialogs);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

interface Answers {
  isAdmin?: boolean;
  /** The companies as the top bar loaded them, perhaps a while ago. */
  inTopBar?: Company[] | null;
}

async function page(
  companies: ListedCompany[] | null,
  { isAdmin = true, inTopBar = companies }: Answers = {},
) {
  answerApi({
    "/api/me": { id: "77777777-7777-4777-8777-777777777777", displayName: "Asha", isAdmin },
    "/api/companies": companies && { companies },
  });
  return (
    <CurrentCompanyProvider companies={inTopBar} initial={inTopBar?.[0] ?? null}>
      <UnsavedEntriesProvider>{await CompaniesPage()}</UnsavedEntriesProvider>
    </CurrentCompanyProvider>
  );
}

/** Opens the page. Gives the means to load it again, as every change does, refused or not. */
async function open(companies: ListedCompany[] | null, answers?: Answers) {
  const { rerender } = render(await page(companies, answers));
  return async (companies: ListedCompany[] | null) => rerender(await page(companies));
}

const row = (company: { name: string }) =>
  screen.getByText(company.name, { selector: "li p" }).closest("li")!;
const press = (name: string, within_: HTMLElement = document.body) =>
  userEvent.click(within(within_).getByRole("button", { name }));

test("lists each company with how many parties it has", async () => {
  await open([A, B, C]);
  expect(within(row(A)).getByText("2 parties")).toBeTruthy();
  expect(within(row(B)).getByText("1 party")).toBeTruthy();
  expect(within(row(C)).getByText("No parties")).toBeTruthy();
});

test("is refused to staff who aren't admins", async () => {
  await expect(open([A], { isAdmin: false })).rejects.toThrow("not found");
  expect(notFound).toHaveBeenCalledOnce();
});

test("says so when the companies can't be loaded", async () => {
  await open(null);
  expect(screen.getByText(/could not be loaded/)).toBeTruthy();
});

test("loads the top bar again when it lists other companies than the page", async () => {
  await open([A, B], { inTopBar: [A] });
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("leaves the top bar alone when it lists the same", async () => {
  await open([A, B]);
  expect(router.refresh).not.toHaveBeenCalled();
});

describe("adding", () => {
  // Not one in a box that is closed.
  const nameField = () => screen.getByRole("textbox", { name: /^Name/ });

  async function add(name: string) {
    await userEvent.type(nameField(), name);
    await press("Add company");
  }

  test("sends the name, and empties the field", async () => {
    await open([A]);
    await add("  Deccan Gases ");
    expect(addCompany).toHaveBeenCalledExactlyOnceWith({ name: "Deccan Gases" });
    expect(nameField()).toHaveProperty("value", "");
  });

  test("a refused name shows why, and is kept", async () => {
    vi.mocked(addCompany).mockResolvedValueOnce(NAME_TAKEN);
    await open([A]);
    await add("anand gases");
    expect(screen.getByRole("alert").textContent).toBe(NAME_TAKEN.error);
    expect(nameField()).toHaveProperty("value", "anand gases");
  });
});

test("a name is kept, with what went wrong, when the page can't be loaded again", async () => {
  const wrong = "Something went wrong. Check whether the change was made, then try again.";
  vi.mocked(addCompany).mockResolvedValueOnce({ error: wrong });
  const reload = await open([A]);
  await userEvent.type(screen.getByRole("textbox", { name: /^Name/ }), "Deccan Gases");
  await press("Add company");
  await reload(null);
  expect(screen.getByRole("textbox", { name: /^Name/ })).toHaveProperty("value", "Deccan Gases");
  expect(screen.getByText(wrong)).toBeTruthy();
});

describe("renaming", () => {
  async function rename(name: string) {
    await press("Rename", row(A));
    const box = screen.getByRole("dialog", { name: "Rename Anand Gases" });
    const field = within(box).getByLabelText(/^Name/);
    expect(field).toHaveProperty("value", "Anand Gases");
    await userEvent.clear(field);
    await userEvent.type(field, name);
    await press("Save name", box);
    return { box, field };
  }

  test("sends the new name for that company", async () => {
    await open([A, B]);
    await rename("Anand Oxygen");
    expect(renameCompany).toHaveBeenCalledExactlyOnceWith(A.id, { name: "Anand Oxygen" });
  });

  test("a refused name shows why, and is kept", async () => {
    vi.mocked(renameCompany).mockResolvedValueOnce(NAME_TAKEN);
    await open([A, B]);
    const { box, field } = await rename("Bharat Gases");
    expect(within(box).getByRole("alert").textContent).toBe(NAME_TAKEN.error);
    expect(field).toHaveProperty("value", "Bharat Gases");
  });
});

describe("deleting", () => {
  const offered = (company: { name: string }) =>
    within(row(company)).queryByRole("button", { name: "Delete" }) !== null;

  test("is offered only on a company with no parties", async () => {
    await open([A, B, C]);
    expect([A, B, C].map(offered)).toEqual([false, false, true]);
  });

  test("is not offered on the last company", async () => {
    await open([C]);
    expect(offered(C)).toBe(false);
  });

  test("asks first", async () => {
    await open([A, C]);
    await press("Delete", row(C));
    expect(deleteCompany).not.toHaveBeenCalled();
    await press("Delete company", screen.getByRole("dialog", { name: "Delete Chetak Gases?" }));
    expect(deleteCompany).toHaveBeenCalledExactlyOnceWith(C.id);
  });

  test.each([
    ["a party has joined it", "Chetak Gases has parties.", [A, { ...C, parties: 1 }]],
    ["it is now the last one", "Chetak Gases is the only company.", [C]],
  ])("a refusal because %s stays to be read", async (_case, error, now) => {
    vi.mocked(deleteCompany).mockResolvedValueOnce({ error });
    const reload = await open([A, C]);
    await press("Delete", row(C));
    await press("Delete company", screen.getByRole("dialog"));
    await reload(now);
    expect(within(screen.getByRole("dialog")).getByRole("alert").textContent).toBe(error);
    expect(offered(C)).toBe(false);
  });
});
