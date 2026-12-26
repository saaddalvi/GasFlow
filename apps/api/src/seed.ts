import type { Database } from "./database";

export const SHOP_NAME = "GasFlow";

// The migration that added companies made this one with this id. Never change it.
const FIRST_COMPANY = { id: "5c3e9a70-2b1d-4f6e-8a47-000000000001", name: "Company A" };

// The ids are fixed so that running the seed again skips a gas that is already
// there, even after an admin has renamed it. Never change or reuse an id.
const STARTING_GASES = [
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000001", name: "Medical oxygen" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000002", name: "Industrial oxygen" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000003", name: "Carbon dioxide" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000004", name: "Ammonia" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000005", name: "Nitrogen" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000006", name: "Argon" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000007", name: "DA (dissolved acetylene)" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000008", name: "Air" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000009", name: "Hydrogen" },
  { id: "0b8f2c6e-1f4a-4d0b-9c55-000000000010", name: "Nitrous oxide" },
];

/** Creates the first company, the shop and the starting gases. Safe to run any number of times. */
export async function seedDatabase(db: Database): Promise<void> {
  await db.$transaction(async (tx) => {
    // Only when there is none at all, since an admin may have renamed or deleted this one.
    if ((await tx.company.count()) === 0) {
      await tx.company.create({ data: FIRST_COMPANY });
    }
    await tx.party.createMany({
      // The shop belongs to no company. Left out, it would get the database's default.
      data: [{ type: "shop", name: SHOP_NAME, companyId: null }],
      skipDuplicates: true,
    });
    await tx.gas.createMany({
      data: STARTING_GASES.map((gas, index) => ({ ...gas, sortOrder: index + 1 })),
      skipDuplicates: true,
    });
  });
}
