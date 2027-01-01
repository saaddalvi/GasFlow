import { z } from "zod";
import { companySchema } from "./company";
import { optionalChoice, queryFlag, queryPage } from "./query";
import { optionalText, requiredText, text } from "./text";

/** The parties staff maintain. The shop is a party too, but only setup creates it. */
export const PARTY_TYPES = ["customer"] as const;

export const partyTypeSchema = z.enum(PARTY_TYPES, "Parties are customers.");

export type PartyType = z.infer<typeof partyTypeSchema>;

/** The types of party as people read them, on the screens and in files. */
export const PARTY_TYPE_NAMES: Record<PartyType, string> = {
  customer: "Customer",
};

export const partySchema = z.object({
  id: z.uuid(),
  type: partyTypeSchema,
  name: z.string().min(1),
  abbreviation: z.string().min(1),
  mobile: z.string().nullable(),
  contactPerson: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  /** The one company it belongs to. */
  company: companySchema,
  /** An inactive party is not offered on anything new. */
  active: z.boolean(),
});

export type Party = z.infer<typeof partySchema>;

/** Runs of spaces as one, so that two names that read alike are alike. */
const singleSpaced = (value: string) => value.replace(/\s+/g, " ");

/** What can be filled in about a party. */
const partyFields = {
  name: requiredText({
    missing: "Enter the party's name.",
    max: 100,
    tooLong: "Use a name of at most 100 characters.",
  }).transform(singleSpaced),
  abbreviation: optionalText({
    max: 10,
    tooLong: "Use an abbreviation of at most 10 characters.",
  }),
  mobile: optionalText({ max: 30, tooLong: "Use a mobile number of at most 30 characters." }),
  contactPerson: optionalText({
    max: 100,
    tooLong: "Use a contact person of at most 100 characters.",
  }),
  address: optionalText({ max: 500, tooLong: "Use an address of at most 500 characters." }),
  notes: optionalText({ max: 1000, tooLong: "Use notes of at most 1000 characters." }),
  active: z.boolean("Say whether the party is active."),
};

export const newPartySchema = z.object({
  /** The company it joins. */
  companyId: z.uuid("Choose a company."),
  /** A new party is a customer, and a request for any other type is refused. */
  type: partyTypeSchema.default("customer"),
  name: partyFields.name,
  abbreviation: partyFields.abbreviation.default(null),
  mobile: partyFields.mobile.default(null),
  contactPerson: partyFields.contactPerson.default(null),
  address: partyFields.address.default(null),
  notes: partyFields.notes.default(null),
  active: partyFields.active.default(true),
});

export type NewParty = z.infer<typeof newPartySchema>;

/**
 * A change to a party: only what it mentions is changed. A party keeps the type
 * it was added with, and its company too once any bill names it.
 */
export const partyChangesSchema = z
  .object({ companyId: z.uuid("Choose a company."), ...partyFields })
  .partial();

export type PartyChanges = z.infer<typeof partyChangesSchema>;

/** Which parties to list. */
export const partyListQuerySchema = z.object({
  /** The company whose parties they are. */
  companyId: z.uuid("Choose a company."),
  /** Part of a name, in any capitals. */
  search: text("Search for one name at a time.").optional(),
  /** A whole name, in any capitals, to find who already has it. */
  named: text("Ask about one name at a time.").transform(singleSpaced).optional(),
  type: optionalChoice(partyTypeSchema),
  /** Whether to include inactive parties. Pickers of new entries leave this off. */
  inactive: queryFlag,
  page: queryPage,
});

export type PartyListQuery = z.infer<typeof partyListQuerySchema>;

/** One page of parties, by name. */
export const partyListSchema = z.object({
  parties: z.array(partySchema),
  /** How many parties match, on every page together. */
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.int().positive(),
});

export type PartyList = z.infer<typeof partyListSchema>;
