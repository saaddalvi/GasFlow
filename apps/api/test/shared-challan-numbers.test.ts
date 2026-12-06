import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/**
 * The agency, with challan 1234 on two dispatches, to City Hospital on 12 November
 * and to Ravi Traders on 20 November.
 */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  const ravi = await agency.addParty("customer", "Ravi Traders");
  const first = await agency.dispatch(customer.id, { number: "1234", date: "2026-11-12" });
  const second = await agency.dispatch(ravi.id, { number: "1234", date: "2026-11-20" });
  return { ...agency, customer, ravi, first, second };
}

test("searching by challan number finds every bill that has it", async () => {
  const { first, second, bills } = await start();

  const { bills: found } = await bills("number=1234");

  expect(found.map(({ id }) => id).sort()).toEqual([first.id, second.id].sort());
});

test("a return written on one of two same-numbered challans stays on that dispatch", async () => {
  const { ravi, second, viewBill, dispatch, gas } = await start();
  const taken = await dispatch(ravi.id, {
    number: "1234",
    date: "2026-11-26",
    lines: [{ gasId: gas("Medical oxygen").id, filled: 0, empty: 9 }],
  });

  const { entries } = (await viewBill(second.id)).returns!;
  expect(entries).toMatchObject([{ challan: { id: taken.id, number: "1234" }, quantity: 5 }]);
  expect((await viewBill(taken.empties!.returnId)).challan).toMatchObject({
    id: taken.id,
    number: "1234",
  });
});
