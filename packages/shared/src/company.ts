import { z } from "zod";
import { requiredText } from "./text";

/** One of the client's own businesses, with its own customers. */
export const companySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
});

export type Company = z.infer<typeof companySchema>;

/** A company as the list of them shows it. */
export const listedCompanySchema = companySchema.extend({
  /** How many parties it has, inactive ones too. */
  parties: z.int().nonnegative(),
});

export type ListedCompany = z.infer<typeof listedCompanySchema>;

/** Every company, by name. */
export const companyListSchema = z.object({
  companies: z.array(listedCompanySchema),
});

export type CompanyList = z.infer<typeof companyListSchema>;

/** What is filled in about a company, new or renamed. Its name is all there is. */
export const companyDetailsSchema = z.object({
  name: requiredText({
    missing: "Enter the company's name.",
    max: 100,
    tooLong: "Use a name of at most 100 characters.",
  }),
});

export type CompanyDetails = z.infer<typeof companyDetailsSchema>;
