"use server";

import type { CompanyDetails } from "@gasflow/shared";
import { sendChange, type Outcome } from "@/lib/api";

// What an admin asks for on the Companies page. The API decides whether the person
// asking is allowed, and checks every value.

export async function addCompany(details: CompanyDetails): Promise<Outcome> {
  return sendChange("POST", "/api/companies", details);
}

export async function renameCompany(companyId: string, details: CompanyDetails): Promise<Outcome> {
  return sendChange("PATCH", companyApiPath(companyId), details);
}

export async function deleteCompany(companyId: string): Promise<Outcome> {
  return sendChange("DELETE", companyApiPath(companyId));
}

function companyApiPath(companyId: string): string {
  return `/api/companies/${encodeURIComponent(companyId)}`;
}
