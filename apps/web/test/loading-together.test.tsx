import { redirect } from "next/navigation";
import { afterEach, describe, expect, test, vi } from "vitest";
import { loadCompanyWith } from "@/app/(app)/load-company";
import BillsPage from "@/app/(app)/bills/page";
import CompaniesPage from "@/app/(app)/companies/page";
import DashboardPage from "@/app/(app)/page";
import PartiesPage from "@/app/(app)/parties/page";
import BalanceRegisterPage from "@/app/(app)/reports/party-balance/page";
import StockPage from "@/app/(app)/reports/stock/page";
import PendingReturnsPage from "@/app/(app)/returns/pending/page";
import UnmatchedReturnsPage from "@/app/(app)/returns/unmatched/page";
import { answerApi } from "./support/api";

// Each request a page waits for before sending the next makes it that much slower to open.

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  notFound: vi.fn(),
  redirect: vi.fn((address: string) => {
    throw new Error(`sent on to ${address}`);
  }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: Object.assign(() => Promise.resolve({ getToken: () => Promise.resolve("token") }), {
    protect: () => Promise.resolve(),
  }),
}));
vi.mock("@/lib/remembered-company", () => ({
  rememberedCompanyId: () => Promise.resolve(undefined),
}));

const A = { id: "11111111-1111-4111-8111-111111111111", name: "Anand Gases", parties: 2 };
const B = { id: "22222222-2222-4222-8222-222222222222", name: "Bharat Gases", parties: 1 };

/** An answer that never comes. */
const HELD = new Promise<never>(() => {});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const inAddress = (companyId: string) => ({ searchParams: Promise.resolve({ companyId }) });

test.each([
  ["Dashboard", DashboardPage, "/api/dashboard"],
  ["Bills", BillsPage, "/api/bills"],
  ["Parties", PartiesPage, "/api/reports/parties"],
  ["Stock", StockPage, "/api/reports/stock"],
  ["Balance register", BalanceRegisterPage, "/api/reports/party-balance"],
  ["Pending returns", PendingReturnsPage, "/api/reports/pending-returns"],
  ["Unmatched returns", UnmatchedReturnsPage, "/api/returns/unmatched"],
])("%s asks for what it shows without waiting for the companies", async (_, Page, path) => {
  const asked = answerApi({ "/api/companies": HELD });
  void Page(inAddress(A.id));
  await vi.waitFor(() => {
    const own = asked.find((address) => address.startsWith(`${path}?`));
    expect(own).toContain(`companyId=${A.id}`);
  });
});

test("Companies asks for the companies without waiting for who is signed in", async () => {
  const asked = answerApi({ "/api/me": HELD });
  void CompaniesPage();
  await vi.waitFor(() => expect(asked).toContain("/api/companies"));
});

describe("what is loaded along with the company", () => {
  const load = vi.fn((companyId: string) => Promise.resolve(`records of ${companyId}`));
  const open = (params: Record<string, string>) =>
    loadCompanyWith("/bills", Promise.resolve(params), load);

  afterEach(() => load.mockClear());

  test("comes with the company the address names", async () => {
    answerApi({ "/api/companies": { companies: [A, B] } });
    const [inCompany, records] = await open({ companyId: B.id });
    expect(inCompany.companyId).toBe(B.id);
    expect(records).toBe(`records of ${B.id}`);
  });

  test("still comes when the companies could not be loaded", async () => {
    answerApi({ "/api/companies": null });
    const [inCompany, records] = await open({ companyId: A.id });
    expect(inCompany).toEqual({ companyId: A.id, company: null });
    expect(records).toBe(`records of ${A.id}`);
  });

  test("is null, with the company kept, when only it could not be loaded", async () => {
    answerApi({ "/api/companies": { companies: [A, B] } });
    load.mockRejectedValueOnce(new Error("The API answered 500."));
    const [inCompany, records] = await open({ companyId: A.id });
    expect(inCompany.companyId).toBe(A.id);
    expect(records).toBeNull();
  });

  test("is not asked for when the address names no company", async () => {
    answerApi({ "/api/companies": { companies: [A] } });
    await expect(open({})).rejects.toThrow(`sent on to /bills?companyId=${A.id}`);
    expect(redirect).toHaveBeenCalledOnce();
    expect(load).not.toHaveBeenCalled();
  });

  test("does not hold up asking which company, when the address names one there is not", async () => {
    answerApi({ "/api/companies": { companies: [A, B] } });
    load.mockReturnValueOnce(HELD);
    const [inCompany, records] = await open({ companyId: "gone" });
    expect(inCompany.instead).toBeDefined();
    expect(records).toBeNull();
  });
});
