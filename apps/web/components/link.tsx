"use client";

import NextLink from "next/link";
import { inCompany } from "@/lib/company-address";
import { useCompanyId } from "./current-company";

/**
 * A link to a page of this app. One to a list, report or form of a company leads to it
 * in the company of the page it is on. Use it in place of the one from Next.js, whose
 * link would lead to the company chosen last, perhaps in another tab.
 */
export function Link({
  href,
  ...props
}: Omit<React.ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={inCompany(href, useCompanyId())} {...props} />;
}
