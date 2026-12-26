"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { localAddress } from "@/lib/company-address";
import { setRememberedCompany } from "@/lib/remembered-company";

/** Remembers the company of a record that has been opened. */
export async function rememberCompany(companyId: string): Promise<void> {
  await auth.protect();
  await setRememberedCompany(companyId);
}

/**
 * Remembers the company chosen and goes to an address in it, or stays when given none.
 * Both are done at once, so that the page being left is not loaded again in between.
 */
export async function chooseCompany(companyId: string, goTo: string | null): Promise<void> {
  await auth.protect();
  await setRememberedCompany(companyId);
  if (goTo !== null) {
    redirect(localAddress(goTo));
  }
}
