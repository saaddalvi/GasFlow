"use client";

import Form from "next/form";
import { COMPANY_PARAM, isOfOneCompany } from "@/lib/company-address";
import { useCompanyId } from "./current-company";

/**
 * A form whose fields go into the address of a page of this app, which stays in the
 * company of the page the form is on. Use it in place of the one from Next.js.
 */
export function SearchForm({
  action,
  children,
  ...props
}: {
  action: string;
  className?: string;
  children: React.ReactNode;
}) {
  // The browser drops what an action asks for, so the company has to be a field.
  const companyId = useCompanyId();

  return (
    <Form action={action} {...props}>
      {companyId && isOfOneCompany(action) && (
        <input type="hidden" name={COMPANY_PARAM} value={companyId} />
      )}
      {children}
    </Form>
  );
}
