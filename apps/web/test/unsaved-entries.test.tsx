// @vitest-environment jsdom
import type { Bill, Party } from "@gasflow/shared";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { startTransition, use, useState } from "react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CancelBill } from "@/app/(app)/bills/[billId]/cancel-bill";
import { CorrectionForm } from "@/app/(app)/bills/[billId]/correct/correction-form";
import { CylindersForm } from "@/app/(app)/bills/add-or-write-off/cylinders-form";
import { addParty, saveBill } from "@/app/(app)/bills/new/actions";
import { BillForm } from "@/app/(app)/bills/new/bill-form";
import { OpeningStockForm } from "@/app/(app)/bills/opening-stock/new/opening-stock-form";
import { addParty as createParty } from "@/app/(app)/parties/actions";
import { PartyForm } from "@/app/(app)/parties/party-form";
import { chooseCompany } from "@/app/(app)/company-actions";
import { CompanyMenu } from "@/components/company-menu";
import { CurrentCompanyProvider } from "@/components/current-company";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { installDialogs } from "./support/dialogs";

// The real forms under the real menu. Only what is outside the page is stood in for:
// Next.js's router, the Server Functions and the lookups.

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => window.location.pathname,
}));
vi.mock("@/app/(app)/company-actions", () => ({
  chooseCompany: vi.fn(() => Promise.resolve()),
  rememberCompany: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/app/(app)/bills/new/actions", () => ({
  saveBill: vi.fn(),
  saveCustomerWriteOff: vi.fn(),
  addParty: vi.fn(),
}));
vi.mock("@/app/(app)/bills/opening-stock/new/actions", () => ({ addOpeningStock: vi.fn() }));
vi.mock("@/app/(app)/parties/actions", () => ({ addParty: vi.fn(), saveParty: vi.fn() }));
vi.mock("@/app/(app)/bills/actions", () => ({ correctBill: vi.fn(), cancelBill: vi.fn() }));

const A = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases" };
const B = { id: "22222222-2222-4222-8222-222222222222", name: "Bharat Gases" };

const oxygen = { id: "33333333-3333-4333-8333-333333333333", name: "Oxygen", active: true };
const argon = { id: "44444444-4444-4444-8444-444444444444", name: "Argon", active: true };
const choices = { startDate: "2026-12-01", today: "2026-12-26", gases: [oxygen, argon] };

const mehta: Party = {
  id: "55555555-5555-4555-8555-555555555555",
  type: "customer",
  name: "Mehta Hospital",
  abbreviation: "MH",
  mobile: null,
  contactPerson: null,
  address: null,
  notes: null,
  company: A,
  active: true,
};

/** Another customer who goes by the same name, which nothing forbids. */
const otherMehta: Party = { ...mehta, id: "66666666-6666-4666-8666-666666666666", mobile: "98200" };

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
  lines: [{ id: "line-1", gas: oxygen, quantity: 5 }],
  company: A,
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
const openingStock: Bill = { ...dispatched, type: "opening_stock", number: "OS-1" };
const addedCylinders: Bill = {
  ...dispatched,
  type: "add_cylinders",
  number: "AC-1",
  company: null,
};

let user: UserEvent;

beforeEach(() => {
  installDialogs();
  Element.prototype.scrollIntoView = () => {};
  user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn((address: string) => {
      // Who has a whole name, if that is what is asked, and otherwise everyone.
      const named = new URL(address, "http://web.test").searchParams.get("named");
      const parties = [mehta, otherMehta].filter(({ name }) => named === null || name === named);
      return Promise.resolve(
        Response.json({ parties, total: parties.length, page: 1, pageSize: 20 }),
      );
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** The top bar of company A, over a page. */
const layout = (page: React.ReactNode) => (
  <CurrentCompanyProvider companies={[A, B]} initial={A}>
    <UnsavedEntriesProvider>
      <CompanyMenu companies={[A, B]} />
      <main>{page}</main>
    </UnsavedEntriesProvider>
  </CurrentCompanyProvider>
);

/** Opens a page of company A with this on it. Gives the means to put another in its place. */
function open(address: string, page: React.ReactNode) {
  window.history.replaceState(null, "", address);
  const { rerender } = render(layout(page));
  return (address: string, page: React.ReactNode) => {
    window.history.replaceState(null, "", address);
    rerender(layout(page));
  };
}

const openNewBill = () => open("/bills/new", <BillForm companyId={A.id} choices={choices} />);

async function switchToB() {
  await user.click(screen.getByText(A.name, { selector: "summary span" }));
  await user.click(screen.getByRole("button", { name: B.name }));
}

const question = () => screen.queryByRole("dialog", { name: "Discard what you entered?" });

function expectAsked() {
  expect(question()).not.toBeNull();
  expect(chooseCompany).not.toHaveBeenCalled();
}

function expectSwitched(goTo: string | null) {
  expect(question()).toBeNull();
  expect(chooseCompany).toHaveBeenCalledExactlyOnceWith(B.id, goTo);
}

const field = (name: RegExp) => screen.getByLabelText(name);
const press = (name: string | RegExp) => user.click(screen.getByRole("button", { name }));

/** Each form, with the page it is on, where switching leads and one thing to change. */
const FORMS = {
  "new bill": {
    address: "/bills/new",
    form: <BillForm companyId={A.id} choices={choices} />,
    change: () => user.type(field(/^Challan No/), "12"),
    leadsTo: `/bills/new?companyId=${B.id}`,
  },
  "correct a dispatch bill": {
    address: `/bills/${dispatched.id}/correct`,
    form: <CorrectionForm correctable={{ bill: dispatched, choices }}>{null}</CorrectionForm>,
    change: () => user.type(field(/^Filled/), "0"),
    leadsTo: `/bills?companyId=${B.id}`,
  },
  "correct opening stock": {
    address: `/bills/${openingStock.id}/correct`,
    form: <CorrectionForm correctable={{ bill: openingStock, choices }}>{null}</CorrectionForm>,
    change: () => press("+ Add line"),
    leadsTo: `/bills?companyId=${B.id}`,
  },
  "correct added cylinders": {
    address: `/bills/${addedCylinders.id}/correct`,
    form: <CorrectionForm correctable={{ bill: addedCylinders, choices }}>{null}</CorrectionForm>,
    change: () => user.selectOptions(field(/^Gas/), argon.id),
    leadsTo: `/bills?companyId=${B.id}`,
  },
  "add or write off cylinders": {
    address: "/bills/add-or-write-off",
    form: <CylindersForm companyId={A.id} choices={choices} />,
    change: () => user.selectOptions(field(/^Type/), "write_off"),
    leadsTo: `/bills/add-or-write-off?companyId=${B.id}`,
  },
  "opening stock": {
    address: "/bills/opening-stock/new",
    form: <OpeningStockForm parties={[{ ...mehta }]} gases={choices.gases} />,
    change: () => user.selectOptions(field(/^Party/), mehta.id),
    leadsTo: `/bills/opening-stock/new?companyId=${B.id}`,
  },
  "cancel a bill": {
    address: `/bills/${dispatched.id}`,
    form: <CancelBill billId={dispatched.id} name="Challan 88" offered />,
    change: () => user.type(field(/^Notes/), "Entered twice"),
    leadsTo: `/bills?companyId=${B.id}`,
  },
  "new party": {
    address: "/parties/new",
    form: <PartyForm companyId={A.id} />,
    change: () => user.type(field(/^Notes/), "Gate 2"),
    leadsTo: `/parties/new?companyId=${B.id}`,
  },
  "edit party": {
    address: `/parties/${mehta.id}/edit`,
    form: <PartyForm party={mehta} />,
    change: () => user.click(field(/^Active/)),
    leadsTo: `/parties?companyId=${B.id}`,
  },
};

describe.each(Object.entries(FORMS))(
  "the form to %s",
  (_name, { address, form, change, leadsTo }) => {
    test("doesn't ask while untouched", async () => {
      open(address, form);
      await switchToB();
      expectSwitched(leadsTo);
    });

    test("asks once changed, and goes on when told to", async () => {
      open(address, form);
      await change();
      await switchToB();
      expectAsked();
      await press("Discard and switch");
      expectSwitched(leadsTo);
    });
  },
);

describe("what counts as a change", () => {
  test("asks once a customer has been chosen with the mouse alone", async () => {
    openNewBill();
    await user.click(screen.getByRole("combobox", { name: /^Customer/ }));
    await user.click((await screen.findAllByRole("option", { name: /Mehta/ }))[0]!);
    await switchToB();
    expectAsked();
  });

  test("choosing another customer of the same name", async () => {
    open("/bills/88/correct", FORMS["correct a dispatch bill"].form);
    await user.click(screen.getByRole("combobox", { name: /^Customer/ }));
    await user.click((await screen.findAllByRole("option", { name: /Mehta/ }))[1]!);
    await switchToB();
    expectAsked();
  });

  test.each(["+ Add line", "+ One line per gas"])("pressing %s", async (button) => {
    openNewBill();
    await press(button);
    await switchToB();
    expectAsked();
  });

  test("removing a line", async () => {
    const bill = {
      ...dispatched,
      lines: [...dispatched.lines, { id: "line-2", gas: argon, quantity: 2 }],
    };
    open(
      "/bills/88/correct",
      <CorrectionForm correctable={{ bill, choices }}>{null}</CorrectionForm>,
    );
    await press(/^Remove\s*line 2/);
    await switchToB();
    expectAsked();
  });

  test("a customer added from the bill", async () => {
    vi.mocked(addParty).mockResolvedValue({ added: mehta });
    openNewBill();
    await press(/^\+ New\s*customer/);
    await user.type(field(/^Name/), mehta.name);
    await press("Add customer");
    await switchToB();
    expectAsked();
  });

  test("not something typed and taken out again", async () => {
    openNewBill();
    await user.type(field(/^Challan No/), "1{Backspace}");
    await switchToB();
    expectSwitched(FORMS["new bill"].leadsTo);
  });
});

describe("a form in a box", () => {
  async function typeInBox() {
    openNewBill();
    await press(/^\+ New\s*customer/);
    await user.type(field(/^Name/), "Mehta");
  }

  test("asks while the box is open", async () => {
    await typeInBox();
    await switchToB();
    expectAsked();
  });

  test("doesn't ask once the box has been cancelled", async () => {
    await typeInBox();
    await user.click(
      within(screen.getByRole("dialog", { name: "New customer" })).getByText("Cancel"),
    );
    await switchToB();
    expectSwitched(FORMS["new bill"].leadsTo);
  });
});

describe("answering", () => {
  async function fillAndSwitch() {
    openNewBill();
    await user.type(field(/^Challan No/), "12");
    await user.type(field(/^Notes/), "By van");
    await user.selectOptions(field(/^Gas/), oxygen.id);
    await user.type(field(/^Filled/), "3");
    await switchToB();
  }

  function expectKept() {
    expect(field(/^Challan No/)).toHaveProperty("value", "12");
    expect(field(/^Notes/)).toHaveProperty("value", "By van");
    expect(field(/^Gas/)).toHaveProperty("value", oxygen.id);
    expect(field(/^Filled/)).toHaveProperty("value", "3");
  }

  test("names the company asked for", async () => {
    await fillAndSwitch();
    expect(question()!.textContent).toContain(B.name);
  });

  test("staying keeps every entry, and the next switch asks again", async () => {
    await fillAndSwitch();
    await press("Stay here");
    expect(question()).toBeNull();
    expect(chooseCompany).not.toHaveBeenCalled();
    expectKept();
    await switchToB();
    expectAsked();
  });

  test("a switch that fails keeps every entry, and the next asks again", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.mocked(chooseCompany).mockRejectedValueOnce(new Error("offline"));
    await fillAndSwitch();
    await press("Discard and switch");
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("could not be switched"),
    );
    expectKept();
    vi.mocked(chooseCompany).mockClear();
    await press(B.name);
    expectAsked();
  });
});

describe("saving", () => {
  async function fillAndSave() {
    openNewBill();
    await user.type(field(/^Challan No/), "12");
    await user.click(screen.getByRole("combobox", { name: /^Customer/ }));
    await user.click((await screen.findAllByRole("option", { name: /Mehta/ }))[0]!);
    await user.selectOptions(field(/^Gas/), oxygen.id);
    await user.type(field(/^Filled/), "3");
    await press("Save bill");
    expect(saveBill).toHaveBeenCalledOnce();
  }

  test("a saved form doesn't ask, though still up", async () => {
    vi.mocked(saveBill).mockResolvedValue({ goTo: "/bills/88" });
    await fillAndSave();
    await switchToB();
    expectSwitched(FORMS["new bill"].leadsTo);
  });

  test("a form that was refused asks", async () => {
    vi.mocked(saveBill).mockResolvedValue({ error: "No." });
    await fillAndSave();
    await switchToB();
    expectAsked();
  });

  test("no company can be chosen until a save has been answered", async () => {
    let answer!: (outcome: { error: string }) => void;
    vi.mocked(saveBill).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fillAndSave();
    await switchToB();
    expect(question()).toBeNull();
    expect(chooseCompany).not.toHaveBeenCalled();
    // eslint-disable-next-line @typescript-eslint/require-await
    await act(async () => answer({ error: "No." }));
    await press(B.name);
    expectAsked();
  });
});

/** A page that a router's `push` leads away from, once the next one has loaded. */
function Routed({ children, next }: { children: React.ReactNode; next: Promise<string> }) {
  const [left, setLeft] = useState(false);

  router.push.mockImplementation(() => startTransition(() => setLeft(true)));
  return left ? <Next page={next} /> : children;
}

function Next({ page }: { page: Promise<string> }) {
  return <p>{use(page)}</p>;
}

describe("the menu while a save is on its way", () => {
  const companyB = () => screen.getByText(B.name, { selector: "li span" }).closest("button")!;

  /** Saves a party, whose answer and next page come when told to. */
  async function saveParty(leaveFirst: boolean) {
    let answer!: (outcome: { goTo: string }) => void;
    let load!: (page: string) => void;
    const next = new Promise<string>((resolve) => (load = resolve));
    vi.mocked(createParty).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const show = (form: React.ReactNode) => <Routed next={next}>{form}</Routed>;
    const goTo = open("/parties/new", show(<PartyForm companyId={A.id} />));
    await user.type(field(/^Name/), "Mehta");
    await press("Create party");
    if (leaveFirst) goTo("/parties", show(<p>Parties</p>));
    return { answer, load };
  }

  test.each([
    ["with its form still up", false],
    ["though its form was left", true],
  ])("is held until the saved record is up, %s", async (_name, leaveFirst) => {
    const { answer, load } = await saveParty(leaveFirst);
    expect(companyB().disabled).toBe(true);
    // eslint-disable-next-line @typescript-eslint/require-await
    await act(async () => answer({ goTo: "/parties/1" }));
    expect(router.push).toHaveBeenCalledOnce();
    expect(companyB().disabled).toBe(true);
    // eslint-disable-next-line @typescript-eslint/require-await
    await act(async () => load("The saved party"));
    expect(screen.queryByText("The saved party")).not.toBeNull();
    expect(companyB().disabled).toBe(false);
  });
});

test("the question goes when the page changes under it", async () => {
  const goTo = open("/bills/new", FORMS["new bill"].form);
  await user.type(field(/^Challan No/), "12");
  await switchToB();
  expectAsked();
  goTo("/bills", <p>Bills</p>);
  expect(question()).toBeNull();
});

test.each([
  ["dispatch bill", dispatched],
  ["added cylinders", addedCylinders],
])("notes a colleague adds don't change an open correction of a %s", async (_name, bill) => {
  const form = (notes: string | null) => (
    <CorrectionForm correctable={{ bill: { ...bill, notes }, choices }}>{null}</CorrectionForm>
  );
  const goTo = open("/bills/88/correct", form(null));
  goTo("/bills/88/correct", form("Gate 2"));
  await switchToB();
  expectSwitched(FORMS["correct a dispatch bill"].leadsTo);
});

test("doesn't ask on a page that switching leaves as it is", async () => {
  // A page that covers every company, with any form on it.
  open("/gases", <PartyForm companyId={A.id} />);
  await user.type(field(/^Name/), "Helium");
  await switchToB();
  expectSwitched(null);
  expect(field(/^Name/)).toHaveProperty("value", "Helium");
});
