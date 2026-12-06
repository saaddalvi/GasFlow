import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

/** The agency, with a customer who has 5 Medical oxygen out since 2 November. */
async function start() {
  const agency = await startAgency();
  const customer = await agency.addParty("customer", "City Hospital");
  const sent = await agency.dispatch(customer.id, { date: "2026-11-02" });
  return { ...agency, customer, sent };
}

test("a return recorded before challans took empties back can still be viewed", async () => {
  const { customer, sent, receiveBeforeChallans, against, viewBill, shop } = await start();

  const old = await receiveBeforeChallans(customer.id, [against(sent, "Medical oxygen", 2)], {
    slipNumber: "S-7",
  });

  expect(await viewBill(old.id)).toMatchObject({
    type: "return_from_customer",
    number: expect.stringMatching(/^RET-/) as string,
    slipNumber: "S-7",
    challan: null,
    from: { id: customer.id },
    to: { id: shop.id },
    lines: [{ gas: { name: "Medical oxygen" }, quantity: 2 }],
  });
  expect((await viewBill(sent.id)).returns).toMatchObject({ returned: 2, pending: 3 });
});

test("an old return can be cancelled, and its cylinders are pending again", async () => {
  const { customer, sent, receiveBeforeChallans, against, cancel, viewBill, pending } =
    await start();
  const old = await receiveBeforeChallans(customer.id, [against(sent, "Medical oxygen", 2)]);

  await cancel(old);

  expect((await viewBill(old.id)).status).toBe("cancelled");
  expect(await pending(customer.id)).toMatchObject([{ returned: 0, pending: 5 }]);
});

test("an old unmatched return is listed and can be matched to a dispatch bill", async () => {
  const agency = await start();
  const { addParty, dispatch, receiveBeforeChallans, unmatchedRow, against } = agency;
  const { unmatchedList, match, viewBill } = agency;
  const clinic = await addParty("customer", "Apollo Clinic");
  const old = await receiveBeforeChallans(clinic.id, [], {
    date: "2026-11-05",
    unmatched: [unmatchedRow("Medical oxygen", 3)],
  });
  const missing = await dispatch(clinic.id, { date: "2026-11-04" });

  expect((await unmatchedList()).rows).toMatchObject([
    { return: { id: old.id, challan: null }, quantity: 3 },
  ]);
  expect(await match(old, against(missing, "Medical oxygen", 3))).toEqual({ unmatched: 0 });

  expect((await unmatchedList()).rows).toEqual([]);
  expect((await viewBill(missing.id)).returns).toMatchObject({ returned: 3, pending: 2 });
});
