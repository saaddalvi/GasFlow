// @vitest-environment jsdom
import type { Company } from "@gasflow/shared";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ChooseCompany } from "@/app/(app)/choose-company";
import { CurrentCompanyProvider, InCompany } from "@/components/current-company";
import { NavBar } from "@/components/nav-bar";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { installDialogs } from "./support/dialogs";

// The real top bar over a page, as the layout puts them together.

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/",
}));
vi.mock("@clerk/nextjs", () => ({
  SignOutButton: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/app/(app)/company-actions", () => ({
  chooseCompany: vi.fn(() => Promise.resolve()),
  rememberCompany: vi.fn(() => Promise.resolve()),
}));

const A = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases" };
const B = { id: "22222222-2222-4222-8222-222222222222", name: "Bharat Gases" };
const C = { id: "33333333-3333-4333-8333-333333333333", name: "Chetak Gases" };

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

interface Loaded {
  /** What the layout loaded. Null when it could not. */
  companies: Company[] | null;
  /** The company the layout works out for a tab that has none yet. */
  initial: Company | null;
  page?: React.ReactNode;
  isAdmin?: boolean;
}

const layout = ({ companies, initial, page, isAdmin }: Loaded) => (
  <CurrentCompanyProvider companies={companies} initial={initial}>
    <UnsavedEntriesProvider>
      <NavBar shopName="GasFlow" companies={companies} isAdmin={isAdmin} />
      <main>{page}</main>
    </UnsavedEntriesProvider>
  </CurrentCompanyProvider>
);

/** Opens a page. Gives the means to load the layout and the page again. */
function open(loaded: Loaded) {
  installDialogs();
  const { rerender } = render(layout(loaded));
  return (loaded: Loaded) => rerender(layout(loaded));
}

const shown = () => screen.getByText("Company:").parentElement!.textContent;
/** The companies in the menu, or null when there is none. */
const menu = () => {
  const list = screen.getByText("Company:").closest("details");
  return list && [...list.querySelectorAll("li")].map((company) => company.textContent);
};

describe("the company shown", () => {
  test("takes its new name at once when renamed", () => {
    const load = open({ companies: [A, B], initial: A });
    load({ companies: [{ ...A, name: "Anand Oxygen" }, B], initial: A });
    expect(shown()).toBe("Company: Anand Oxygen");
  });

  test("gives way to the only one left when deleted", () => {
    const load = open({ companies: [A, B], initial: A });
    load({ companies: [B], initial: B });
    expect(shown()).toBe("Company: Bharat Gases");
  });

  test("gives way to choosing when deleted and several are left", () => {
    const load = open({ companies: [A, B, C], initial: A });
    load({ companies: [B, C], initial: null });
    expect(shown()).toBe("Company: Choose company");
    expect(menu()).toEqual(["Bharat Gases", "Chetak Gases"]);
  });

  test("stays when the companies can't be loaded again", () => {
    const load = open({ companies: [A, B], initial: A });
    load({ companies: null, initial: null });
    expect(shown()).toBe("Company: Anand Gases");
  });

  test("is let go when deleted, though a load failed in between", () => {
    const load = open({ companies: [A, B], initial: A });
    load({ companies: null, initial: null });
    load({ companies: [B], initial: B });
    expect(shown()).toBe("Company: Bharat Gases");
  });

  test("is a record's own, though added since the companies were loaded", () => {
    const load = open({ companies: [A, B], initial: A });
    load({
      companies: [A, B],
      initial: A,
      page: <InCompany company={C} record="p1" children={null} />,
    });
    expect(shown()).toBe("Company: Chetak Gases");
  });

  test("stays the tab's when another tab chooses another", () => {
    const load = open({ companies: [A, B], initial: A });
    load({ companies: [A, B], initial: B });
    expect(shown()).toBe("Company: Anand Gases");
  });
});

test("a company that is added shows in the menu at once", () => {
  const load = open({ companies: [A], initial: A });
  expect(menu()).toBeNull();
  load({ companies: [A, B], initial: A });
  expect(menu()).toEqual(["Anand Gases", "Bharat Gases"]);
});

describe("companies changed from another tab", () => {
  const inA = (companies: Company[] | undefined) => (
    <InCompany company={A} companies={companies}>
      Bills
    </InCompany>
  );

  test.each([
    ["one was added", inA([A, B, C])],
    ["one was deleted", inA([A])],
    ["one was renamed", inA([A, { ...B, name: "Bharat Oxygen" }])],
    ["the one here was deleted", <ChooseCompany key="" companies={[B, C]} address="/bills" />],
    ["a record is of one not known here", <InCompany key="" company={C} record="p1" children="" />],
  ])("are loaded again once a page finds that %s", (_case, page) => {
    open({ companies: [A, B], initial: A, page });
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  test.each([
    ["the page knows the same ones", inA([{ ...A }, { ...B }])],
    ["the page couldn't load them", inA(undefined)],
    ["the page is of a shop bill", <InCompany key="" company={null} record="b1" children="" />],
  ])("are not when %s", (_case, page) => {
    open({ companies: [A, B], initial: A, page });
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

describe("the way to the Companies page", () => {
  const links = () =>
    screen
      .queryAllByRole("link", { name: /companies/i, hidden: true })
      .map((link) => link.getAttribute("href"));

  test("is in the company menu alone when there are several", () => {
    open({ companies: [A, B], initial: A, isAdmin: true });
    const list = screen.getByText("Company:").closest("details")!;
    const link = within(list).getByRole("link", { name: "Manage companies", hidden: true });
    expect(link.getAttribute("href")).toBe("/companies");
    expect(links()).toHaveLength(1);
  });

  test("closes the menu when followed", async () => {
    open({ companies: [A, B], initial: A, isAdmin: true });
    const list = screen.getByText("Company:").closest("details")!;
    await userEvent.click(list.querySelector("summary")!);
    const link = within(list).getByRole("link", { name: "Manage companies" });
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    expect(list.open).toBe(false);
  });

  test("is in the account menu, wide and narrow, when there is one", () => {
    open({ companies: [A], initial: A, isAdmin: true });
    expect(links()).toEqual(["/companies", "/companies"]);
  });

  test("doesn't move when the companies can't be loaded again", () => {
    const load = open({ companies: [A, B], initial: A, isAdmin: true });
    load({ companies: null, initial: null, isAdmin: true });
    expect(links()).toHaveLength(1);
  });

  test.each([
    ["one company", [A]],
    ["several", [A, B]],
  ])("is not shown to staff who aren't admins, with %s", (_case, companies) => {
    open({ companies, initial: A });
    expect(links()).toEqual([]);
  });
});
