import { z } from "zod";
import { billPartySchema, billSchema, quantitySchema } from "./bill";
import { gasSchema } from "./gas";
import { partyListQuerySchema, partySchema } from "./party";
import { optionalChoice, queryPage } from "./query";

/**
 * Cylinders coming back against one gas on a dispatch bill or opening stock.
 */
export const newAllocationSchema = z.object(
  {
    // In small letters, as the database gives ids back, so that they can be matched.
    billId: z.uuid("Choose a bill on each row.").toLowerCase(),
    gasId: z.uuid("Choose a gas on each row.").toLowerCase(),
    quantity: quantitySchema,
  },
  "Fill in each row.",
);

export type NewAllocation = z.infer<typeof newAllocationSchema>;

/**
 * Cylinders coming back that are in excess of everything pending, and so are
 * matched to no bill yet.
 */
export const newUnmatchedSchema = z.object(
  {
    gasId: z.uuid("Choose a gas on each unmatched row.").toLowerCase(),
    quantity: quantitySchema,
  },
  "Fill in each unmatched row.",
);

export type NewUnmatched = z.infer<typeof newUnmatchedSchema>;

/** Asks what a customer can return or have written off cylinders against on a date. */
export const pendingQuerySchema = z.object({
  customerId: z.uuid("Choose a customer."),
  date: z.iso.date("Choose the return date."),
});

export type PendingQuery = z.infer<typeof pendingQuerySchema>;

/** One gas on one dispatch bill or opening stock. */
export const pendingRowSchema = z.object({
  bill: billSchema.pick({ id: true, type: true, number: true, date: true }),
  gas: gasSchema.pick({ id: true, name: true }),
  sent: z.int().positive(),
  returned: z.int().nonnegative(),
  writtenOff: z.int().nonnegative(),
  pending: z.int().nonnegative(),
});

export type PendingRow = z.infer<typeof pendingRowSchema>;

/** A row with cylinders pending, and how long they have been out. */
const daysOutRowSchema = pendingRowSchema.extend({
  /** The days since the bill's date, which for opening stock is the start date. */
  daysOut: z.int().nonnegative(),
  /** Whether the days out exceed the overdue limit. */
  overdue: z.boolean(),
});

/** The rows with cylinders pending, the oldest first. */
export const pendingListSchema = z.object({ rows: z.array(daysOutRowSchema) });

export type PendingList = z.infer<typeof pendingListSchema>;

/** One customer to narrow a list to, as a query string may name them. */
const onlyCustomer = optionalChoice(z.uuid("Choose a customer.").toLowerCase());

/** Asks for a company's pending cylinders, every customer's or one's, a page at a time. */
export const pendingReturnListQuerySchema = z.object({
  companyId: z.uuid("Choose a company."),
  customerId: onlyCustomer,
  page: queryPage,
});

export type PendingReturnListQuery = z.infer<typeof pendingReturnListQuerySchema>;

/** One gas on one dispatch bill or opening stock, with whose cylinders are out on it. */
export const pendingReturnSchema = daysOutRowSchema.extend({
  /** Nothing can be received from an inactive customer. */
  customer: partySchema.pick({ id: true, name: true, active: true }),
});

export type PendingReturn = z.infer<typeof pendingReturnSchema>;

/** One page of what a company's customers have yet to return, the longest out first. */
export const pendingReturnListSchema = z.object({
  rows: z.array(pendingReturnSchema),
  /** How many such rows there are, on every page together. */
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.int().positive(),
});

export type PendingReturnList = z.infer<typeof pendingReturnListSchema>;

/** Which customers the customer picker offers. */
export const returnCustomerListQuerySchema = partyListQuerySchema.pick({
  companyId: true,
  search: true,
  page: true,
});

export type ReturnCustomerListQuery = z.infer<typeof returnCustomerListQuerySchema>;

/** One page of the active customers by name, each with what they have pending. */
export const returnCustomerListSchema = z.object({
  customers: z.array(
    partySchema
      .pick({ id: true, name: true, mobile: true, contactPerson: true, address: true })
      .extend({
        /** Cylinders pending on all their bills together, of every gas. */
        pending: z.int().nonnegative(),
      }),
  ),
  /** How many customers match, on every page together. */
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.int().positive(),
});

export type ReturnCustomerList = z.infer<typeof returnCustomerListSchema>;

/** Asks for a company's unmatched returns, every customer's or one's, a page at a time. */
export const unmatchedListQuerySchema = z.object({
  companyId: z.uuid("Choose a company."),
  customerId: onlyCustomer,
  page: queryPage,
});

export type UnmatchedListQuery = z.infer<typeof unmatchedListQuerySchema>;

/** The unmatched cylinders of one gas on one return. */
export const unmatchedRowSchema = z.object({
  return: billSchema.pick({ id: true, number: true, date: true, challan: true }),
  customer: billPartySchema.pick({ id: true, name: true }),
  gas: gasSchema.pick({ id: true, name: true }),
  quantity: z.int().positive(),
});

export type UnmatchedRow = z.infer<typeof unmatchedRowSchema>;

/** One page of the unmatched cylinders, the oldest return first. */
export const unmatchedListSchema = z.object({
  rows: z.array(unmatchedRowSchema),
  /** How many such rows there are, on every page together. */
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.int().positive(),
});

export type UnmatchedList = z.infer<typeof unmatchedListSchema>;

/**
 * Unmatched cylinders of one gas to be matched to a dispatch bill or opening
 * stock. Which return they are on is said beside this.
 */
export const newMatchSchema = z.object({
  billId: z.uuid("Choose a bill to match to.").toLowerCase(),
  gasId: z.uuid("Choose a gas to match.").toLowerCase(),
  quantity: quantitySchema,
});

export type NewMatch = z.infer<typeof newMatchSchema>;

/** What a match leaves. */
export const matchedSchema = z.object({
  /** How many cylinders of the gas the return still has unmatched. */
  unmatched: z.int().nonnegative(),
});

export type Matched = z.infer<typeof matchedSchema>;
