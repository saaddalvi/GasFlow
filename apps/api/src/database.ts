import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client";

export type Database = PrismaClient;

/** The database as it is inside one transaction. */
export type Transaction = Prisma.TransactionClient;

export function createDatabase(url: string): Database {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

/** Whether a save was refused because it would repeat something that must be unique. */
export function isRepeat(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Whether a save was refused because something it names is not there. */
export function isUnknownReference(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003";
}

/** Whether a change was refused because what it changes is not there. */
export function isMissing(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

/** Matches text that has this in it, in any capitals. */
export function containing(text: string) {
  return { contains: asItself(text), mode: "insensitive" as const };
}

/** Matches text that is this and no more, in any capitals. */
export function sameAs(text: string) {
  return { equals: asItself(text), mode: "insensitive" as const };
}

/** Text as itself in a LIKE pattern, which Prisma leaves to its caller. */
function asItself(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
