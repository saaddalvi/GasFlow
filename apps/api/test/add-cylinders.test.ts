import { billSchema } from "@gasflow/shared";
import { expect, test } from "vitest";
import { startAgency } from "./support/agency";

const NO_SUPPLIER = "Cylinders are added from no one. Write where they came from in the notes.";

test("an admin adds cylinders to the shop, and the totals rise", async () => {
  const { admin, shop, asLines, addCylindersFor, postBill, viewBill, figures } =
    await startAgency();

  const response = await postBill(
    addCylindersFor({
      notes: "  Bought new.  ",
      lines: asLines([
        { gas: "Medical oxygen", fillState: "empty", quantity: 10 },
        { gas: "Medical oxygen", fillState: "filled", quantity: 2 },
        { gas: "Argon", fillState: "defective", quantity: 1 },
      ]),
    }),
    admin,
  );

  expect(response.statusCode).toBe(201);
  const added = billSchema.parse(response.json());
  expect(added).toMatchObject({
    type: "add_cylinders",
    number: "ADD-20261126-001",
    date: "2026-11-26",
    status: "posted",
    from: null,
    to: { id: shop.id, type: "shop" },
    notes: "Bought new.",
    lines: [
      { gas: { name: "Medical oxygen" }, fillState: "empty", quantity: 10 },
      { gas: { name: "Medical oxygen" }, fillState: "filled", quantity: 2 },
      { gas: { name: "Argon" }, fillState: "defective", quantity: 1 },
    ],
    enteredBy: { displayName: "Asha Patil" },
    returns: null,
  });
  expect(await viewBill(added.id)).toEqual(added);
  expect(await figures("Medical oxygen")).toEqual({
    shop: { filled: 2, empty: 10, defective: 0 },
    customers: 0,
    refillers: 0,
    total: 12,
  });
  expect(await figures("Argon")).toMatchObject({ shop: { defective: 1 }, total: 1 });
});

test("cylinders are added with no supplier, and where they came from goes in the notes", async () => {
  const { admin, shop, addCylindersFor, postBill, figures } = await startAgency();

  const response = await postBill(addCylindersFor({ notes: "From Sharp Cylinders." }), admin);

  expect(response.statusCode).toBe(201);
  expect(billSchema.parse(response.json())).toMatchObject({
    from: null,
    to: { id: shop.id },
    notes: "From Sharp Cylinders.",
  });
  expect(await figures("Medical oxygen")).toMatchObject({ customers: 0, total: 5 });
});

test.each([
  ["a party's id", "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed"],
  ["none, spelled out", null],
])("adding cylinders with a supplier id of %s is refused", async (_case, supplierId) => {
  const { admin, addCylindersFor, postBill, bills } = await startAgency();

  const response = await postBill(addCylindersFor({ supplierId }), admin);

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ message: NO_SUPPLIER });
  expect(await bills()).toMatchObject({ total: 0 });
});

test("staff who are not admins cannot add cylinders", async () => {
  const { staff, addCylindersFor, postBill, bills, report } = await startAgency();

  const response = await postBill(addCylindersFor(), staff);

  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ message: "Only an admin can add cylinders." });
  expect(await bills()).toMatchObject({ total: 0 });
  expect((await report()).rows.every((row) => row.total === 0)).toBe(true);
});

test("an admin corrects an add cylinders bill, and the earlier version is kept", async () => {
  const agency = await startAgency();
  const { admin, shop, asLines, addCylindersFor, postBill, correct } = agency;
  const added = billSchema.parse((await postBill(addCylindersFor(), admin)).json());

  const corrected = await correct(added, {
    date: "2026-11-20",
    notes: "Counted again.",
    lines: asLines([{ gas: "Medical oxygen", fillState: "empty", quantity: 8 }]),
  });

  expect(corrected).toMatchObject({
    id: added.id,
    // The app issued the number, which stays though the date does not.
    number: "ADD-20261126-001",
    date: "2026-11-20",
    from: null,
    to: { id: shop.id },
    notes: "Counted again.",
    lines: [{ quantity: 8 }],
    lastCorrection: { correctedBy: { displayName: "Asha Patil" } },
    earlierVersions: [{ date: "2026-11-26", from: null, notes: null, lines: [{ quantity: 5 }] }],
  });
  expect(await agency.figures("Medical oxygen", "date=2026-11-20")).toMatchObject({
    shop: { empty: 8 },
    total: 8,
  });
});

test("a correction cannot name a supplier", async () => {
  const agency = await startAgency();
  const { admin, shop, addCylindersFor, postBill, correctionFor, postCorrection } = agency;
  const added = billSchema.parse((await postBill(addCylindersFor(), admin)).json());

  const response = await postCorrection(
    added,
    correctionFor(added, { supplierId: shop.id }),
    admin,
  );

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ message: NO_SUPPLIER });
  expect(await agency.viewBill(added.id)).toEqual(added);
});

test("the totals rise from the bill's date on", async () => {
  const { admin, addCylindersFor, postBill, figures } = await startAgency();

  await postBill(addCylindersFor({ date: "2026-11-20" }), admin);

  expect(await figures("Medical oxygen", "date=2026-11-19")).toMatchObject({ total: 0 });
  expect(await figures("Medical oxygen", "date=2026-11-20")).toMatchObject({ total: 5 });
});

test("an admin cancels an add cylinders bill, and the totals fall back", async () => {
  const { admin, addCylindersFor, postBill, cancel, figures } = await startAgency();
  const added = billSchema.parse((await postBill(addCylindersFor(), admin)).json());

  const cancelled = await cancel(added, { reason: "duplicate_entry" });

  expect(cancelled).toMatchObject({
    status: "cancelled",
    cancellation: { reason: "duplicate_entry", cancelledBy: { displayName: "Asha Patil" } },
  });
  expect(await figures("Medical oxygen")).toMatchObject({ shop: { empty: 0 }, total: 0 });
  // The number the app issued is not issued again.
  const next = await postBill(addCylindersFor(), admin);
  expect(next.json()).toMatchObject({ number: "ADD-20261126-002" });
});
