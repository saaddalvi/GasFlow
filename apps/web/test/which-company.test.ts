import { describe, expect, test } from "vitest";
import { whichCompany } from "@/lib/which-company";

const a = { id: "a", name: "Anand Gases" };
const b = { id: "b", name: "Bharat Gases" };

describe("with several companies", () => {
  test("the address says which, whatever is remembered", () => {
    expect(whichCompany([a, b], { asked: "a", remembered: "b" })).toEqual({ company: a });
  });

  test("an address that names none is sent on to the remembered one", () => {
    expect(whichCompany([a, b], { remembered: "b" })).toEqual({ sendOnTo: b });
  });

  test("an address that names one since deleted is sent on to the remembered one", () => {
    expect(whichCompany([a, b], { asked: "gone", remembered: "b" })).toEqual({ sendOnTo: b });
  });

  test("nothing remembered means asking", () => {
    expect(whichCompany([a, b], {})).toEqual({ ask: true });
  });

  test("a remembered company since deleted means asking", () => {
    expect(whichCompany([a, b], { remembered: "gone" })).toEqual({ ask: true });
  });
});

describe("with one company", () => {
  test("it is current when nothing is remembered", () => {
    expect(whichCompany([a], {})).toEqual({ sendOnTo: a });
  });

  test("it is current when the address and the remembered one are both gone", () => {
    expect(whichCompany([a], { asked: "gone", remembered: "gone" })).toEqual({ sendOnTo: a });
  });

  test("an address that names it stays as it is", () => {
    expect(whichCompany([a], { asked: "a" })).toEqual({ company: a });
  });
});
