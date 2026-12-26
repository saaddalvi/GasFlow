import { describe, expect, test } from "vitest";
import {
  inCompany,
  isOfOneCompany,
  localAddress,
  whereSwitchingGoes,
  withCompany,
} from "@/lib/company-address";

const COMPANY_PAGES = [
  "/",
  "/bills",
  "/bills/new",
  "/bills/add-or-write-off",
  "/bills/opening-stock/new",
  "/parties",
  "/parties/new",
  "/returns/pending",
  "/returns/unmatched",
  "/reports/stock",
  "/reports/party-balance",
  "/reports/holdings",
];
const SHARED_PAGES = ["/gases", "/staff", "/companies", "/reports/ledger", "/backup"];
const RECORD_PAGES = [
  "/bills/b1",
  "/bills/b1/correct",
  "/parties/p1",
  "/parties/p1/edit",
  "/reports/holdings?partyId=p1",
];

describe("which addresses carry a company", () => {
  test.each(COMPANY_PAGES)("%s does", (address) => {
    expect(isOfOneCompany(address)).toBe(true);
  });

  test.each([...SHARED_PAGES, ...RECORD_PAGES])("%s does not", (address) => {
    expect(isOfOneCompany(address)).toBe(false);
  });
});

describe("putting an address in a company", () => {
  test("keeps what else it asks for", () => {
    expect(inCompany("/bills?status=posted&page=2", "a")).toBe(
      "/bills?status=posted&page=2&companyId=a",
    );
  });

  test("replaces the company it named, even one named twice", () => {
    expect(inCompany("/bills?companyId=x&companyId=y", "a")).toBe("/bills?companyId=a");
  });

  test("leaves a record or a shared page alone", () => {
    expect(inCompany("/parties/p1?bills=all#activity", "a")).toBe("/parties/p1?bills=all#activity");
    expect(inCompany("/reports/ledger?date=2026-12-01", "a")).toBe(
      "/reports/ledger?date=2026-12-01",
    );
  });

  test("leaves the address alone while no company is known", () => {
    expect(inCompany("/bills?page=2", undefined)).toBe("/bills?page=2");
  });
});

describe("naming a company whatever the address", () => {
  // Otherwise a page that turns out to need one would send the browser to itself for ever.
  test("adds it to a card of a party there is not", () => {
    expect(withCompany("/reports/holdings?partyId=gone", "a")).toBe(
      "/reports/holdings?partyId=gone&companyId=a",
    );
  });
});

describe("where switching goes", () => {
  test.each(COMPANY_PAGES)("%s stays the same page, without its filters", (path) => {
    expect(whereSwitchingGoes(`${path}?companyId=a&page=2&search=x`, "b")).toBe(
      `${path}?companyId=b`,
    );
  });

  test.each([
    ["/bills/b1", "/bills?companyId=b"],
    ["/bills/b1/correct", "/bills?companyId=b"],
    ["/parties/p1?bills=all", "/parties?companyId=b"],
    ["/parties/p1/edit", "/parties?companyId=b"],
    ["/reports/holdings?partyId=p1&full=true", "/reports/holdings?companyId=b"],
  ])("%s goes to %s", (from, to) => {
    expect(whereSwitchingGoes(from, "b")).toBe(to);
  });

  test.each([...SHARED_PAGES, "/reports/ledger?date=2026-12-01"])("%s stays", (address) => {
    expect(whereSwitchingGoes(address, "b")).toBeNull();
  });
});

describe("where a request may send the browser", () => {
  test("a page of this app", () => {
    expect(localAddress("/bills?companyId=a")).toBe("/bills?companyId=a");
  });

  test.each([
    "https://example.com/x",
    "//example.com/x",
    "/\\example.com/x",
    "/x/..//example.com",
    "javascript:alert(1)",
  ])("not %s", (address) => {
    expect(localAddress(address)).toBe("/");
  });
});
