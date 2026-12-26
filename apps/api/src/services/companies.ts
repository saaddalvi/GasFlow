import type { Company, CompanyDetails, ListedCompany } from "@gasflow/shared";
import { isMissing, isRepeat, type Database } from "../database";
import { Refusal } from "../refusal";

/** The columns the API reports for a company. */
export const COMPANY = { id: true, name: true } as const;

/** Every company by name, each with how many parties it has, inactive ones too. */
export async function listCompanies(db: Database): Promise<ListedCompany[]> {
  const companies = await db.company.findMany({
    select: { ...COMPANY, _count: { select: { parties: true } } },
    orderBy: { name: "asc" },
  });
  return companies.map(({ _count, ...company }) => ({ ...company, parties: _count.parties }));
}

export function createCompany(db: Database, { name }: CompanyDetails): Promise<Company> {
  return refusingNameTakenOrMissing(db.company.create({ data: { name }, select: COMPANY }));
}

export function renameCompany(
  db: Database,
  companyId: string,
  { name }: CompanyDetails,
): Promise<Company> {
  return refusingNameTakenOrMissing(
    db.company.update({ where: { id: companyId }, data: { name }, select: COMPANY }),
  );
}

/** Deletes a company that has no parties, active or not, unless it is the last one. */
export function deleteCompany(db: Database, companyId: string): Promise<void> {
  return db.$transaction(async (tx) => {
    // Every company is held, so that the last two cannot be deleted at once. No
    // party can join one meanwhile, and one that is joining is waited for.
    await tx.$queryRaw`SELECT 1 FROM companies ORDER BY id FOR UPDATE`;
    const company = await tx.company.findUnique({
      where: { id: companyId },
      select: { name: true, _count: { select: { parties: true } } },
    });
    if (!company) {
      throw noSuchCompany();
    }
    if (company._count.parties > 0) {
      throw new Refusal(409, `${company.name} has parties, so it cannot be deleted.`);
    }
    if ((await tx.company.count()) === 1) {
      throw new Refusal(409, `${company.name} is the only company, so it cannot be deleted.`);
    }
    await tx.company.delete({ where: { id: companyId } });
  });
}

/** Turns away a request about a company that there isn't, rather than answer it with nothing. */
export async function refuseUnknownCompany(db: Database, companyId: string): Promise<void> {
  const company = await db.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) {
    throw noSuchCompany();
  }
}

export function noSuchCompany(): Refusal {
  return new Refusal(404, "There is no such company.");
}

/**
 * Refuses a name that another company has, which the database keeps apart whatever
 * the capitals, even between saves at once, and a company that is no longer there.
 */
async function refusingNameTakenOrMissing<T>(save: PromiseLike<T>): Promise<T> {
  try {
    return await save;
  } catch (error) {
    // A company's name is the one unique thing a save can collide on.
    if (isRepeat(error)) {
      throw new Refusal(409, "There is already a company with that name.");
    }
    if (isMissing(error)) {
      throw noSuchCompany();
    }
    throw error;
  }
}
