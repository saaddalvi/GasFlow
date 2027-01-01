import type { Company } from "@gasflow/shared";
import { redirect } from "next/navigation";
import { LoadError } from "@/components/load-error";
import { fetchCompanies, orNull } from "@/lib/api";
import { COMPANY_PARAM, withCompany } from "@/lib/company-address";
import { rememberedCompanyId } from "@/lib/remembered-company";
import { whichCompany } from "@/lib/which-company";
import { ChooseCompany } from "./choose-company";

/** The company of a page, as its address says. */
interface PageCompany {
  companyId: string;
  /** Null when the companies could not be loaded, though the address names one. */
  company: Company | null;
  /** Every company there is, or undefined when they could not be loaded. */
  companies?: Company[];
  instead?: undefined;
}

interface NoPageCompany {
  companyId?: undefined;
  company?: undefined;
  /** What to show in place of the page. */
  instead: React.JSX.Element;
}

/**
 * The company of a page that needs one, or what to show in place of the page. An address
 * that names no company there is gets sent on to the one that does, once it is known.
 */
export async function loadCompany(
  path: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<PageCompany | NoPageCompany> {
  const [params, listed, remembered] = await Promise.all([
    searchParams,
    orNull(fetchCompanies()),
    rememberedCompanyId(),
  ]);
  const named = params[COMPANY_PARAM];
  const asked = typeof named === "string" ? named : undefined;
  if (!listed) {
    // A page that names one still tries, so that a part-filled form stays up.
    return asked
      ? { companyId: asked, company: null }
      : {
          instead: (
            <LoadError>
              The page could not be loaded. Check that the API is running, then reload the page.
            </LoadError>
          ),
        };
  }
  const companies = listed.map(({ id, name }) => ({ id, name }));
  const { company, sendOnTo } = whichCompany(companies, { asked, remembered });
  if (company) {
    return { companyId: company.id, company, companies };
  }
  const address = addressOf(path, params);
  if (sendOnTo) {
    redirect(withCompany(address, sendOnTo.id));
  }
  return {
    instead: <ChooseCompany companies={companies} address={address} />,
  };
}

/**
 * The company of a page, as `loadCompany` gives it, and what the page shows of that
 * company. Both are asked for at once, as the address nearly always names the company.
 * What the page shows is null when it could not be loaded, or there is no company.
 */
export async function loadCompanyWith<Loaded>(
  path: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
  load: (companyId: string) => Promise<Loaded>,
): Promise<[PageCompany | NoPageCompany, Loaded | null]> {
  const { [COMPANY_PARAM]: named } = await searchParams;
  // A page is only ever of the company its address names: any other address is sent on.
  const loading = typeof named === "string" && named ? orNull(load(named)) : null;
  const inCompany = await loadCompany(path, searchParams);
  return [inCompany, inCompany.companyId ? await loading : null];
}

function addressOf(path: string, params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) =>
      [value ?? []].flat().map((one) => [name, one]),
    ),
  );
  return `${path}?${query}`;
}
