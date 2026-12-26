"use client";

import type { Company } from "@gasflow/shared";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { chooseCompany, rememberCompany } from "@/app/(app)/company-actions";

interface TopBarCompany {
  /** Every company, as last loaded with the top bar. Null until they have been. */
  companies: Company[] | null;
  /** The company the top bar shows. Null until one is known. */
  company: Company | null;
  /** Shows the company of the page on screen. */
  show: (company: Company) => void;
  /** Remembers the company of a record being opened. */
  remember: (companyId: string) => void;
  /** Settles once whatever is being remembered has been. */
  remembered: () => Promise<void>;
}

const TopBarContext = createContext<TopBarCompany | null>(null);

/** The company that links and forms lead to. */
const CompanyIdContext = createContext<string | undefined>(undefined);

/**
 * Holds the company of this tab, around the top bar and the page. The layout is not
 * rendered again from page to page, so each page says which company it is for.
 */
export function CurrentCompanyProvider({
  companies: given,
  initial,
  children,
}: {
  /** Every company. Null when they could not be loaded. */
  companies: Company[] | null;
  /**
   * The company to show until a page says otherwise. Once one has, a change to this,
   * such as another tab's choice, is no concern of this tab's.
   */
  initial: Company | null;
  children: React.ReactNode;
}) {
  const [shown, show] = useState(initial);
  const [companies, setCompanies] = useState(given);
  if (given && given !== companies) {
    setCompanies(given);
    // One that was listed and no longer is has been deleted. One that never was may be
    // newer than the list.
    if (shown && has(companies, shown) && !has(given, shown)) show(null);
  }
  const company = shown ?? initial;
  const remembering = useRef(Promise.resolve());

  const remember = useCallback((companyId: string) => {
    // Failing only means that the choice before is remembered.
    remembering.current = rememberCompany(companyId).catch(console.error);
  }, []);
  const remembered = useCallback(() => remembering.current, []);
  const topBar = useMemo(
    () => ({ companies, company, show, remember, remembered }),
    [companies, company, remember, remembered],
  );

  return (
    <TopBarContext value={topBar}>
      <CompanyIdContext value={company?.id}>{children}</CompanyIdContext>
    </TopBarContext>
  );
}

/** Whether this company is among them, whatever its name. */
function has(companies: Company[] | null, { id }: Company): boolean {
  return companies?.some((company) => company.id === id) ?? false;
}

function useTopBar(): TopBarCompany {
  const topBar = useContext(TopBarContext);
  if (!topBar) {
    throw new Error("There is no CurrentCompanyProvider around this.");
  }
  return topBar;
}

/** The company the top bar shows. */
export function useShownCompany(): Company | null {
  return useTopBar().company;
}

/** The id of the company of the page, for what leads elsewhere from it. */
export function useCompanyId(): string | undefined {
  return useContext(CompanyIdContext);
}

/**
 * Loads the top bar again when a page finds that its companies are out of date, as when
 * one was added, renamed or deleted from another tab. The layout is not rendered again
 * from page to page, so it would not find out by itself.
 */
export function useKeepCompaniesCurrent(
  /** Every company, as the page knows them. */
  every: Company[] | undefined,
  /** The page's own, for a page that knows no others. */
  own?: Company | null,
) {
  const { companies } = useTopBar();
  const router = useRouter();
  const inTopBar = (company: Company) =>
    companies?.some(({ id, name }) => id === company.id && name === company.name);
  const known = every ?? (own ? [own] : []);
  // One that could not be loaded at all is asked for by the menu.
  const outdated =
    companies !== null &&
    (!known.every(inTopBar) || (every !== undefined && every.length !== companies.length));

  useEffect(() => {
    if (outdated) router.refresh();
  }, [outdated, router]);
}

/** Around a page of one company: shows it in the top bar, and keeps the page's links in it. */
export function InCompany({
  company,
  companyId = company?.id,
  companies,
  record,
  children,
}: {
  /** Null if it is not known, or the page is of a shop bill. The top bar then stays as it is. */
  company: Company | null;
  /** Given when the address says which company, even if the company could not be loaded. */
  companyId?: string;
  /** Every company, if the page has loaded them. */
  companies?: Company[];
  /** The id of the one bill or party the page is about, whose company is then remembered. */
  record?: string;
  children: React.ReactNode;
}) {
  const { show, remember } = useTopBar();
  const tabCompanyId = useCompanyId();
  const id = company?.id;
  const name = company?.name;
  const opened = useRef<string>(undefined);
  useKeepCompaniesCurrent(companies, company);

  useEffect(() => {
    if (id && name) show({ id, name });
  }, [id, name, show]);

  // Once, as the record is opened. Were it to run again when the page loads again, a
  // record could write its own company back over one chosen since.
  useEffect(() => {
    if ((record && !id) || opened.current === record) return;
    opened.current = record;
    if (record && id) remember(id);
  }, [record, id, remember]);

  return <CompanyIdContext value={companyId ?? tabCompanyId}>{children}</CompanyIdContext>;
}

/** Chooses a company and goes to an address in it, or stays on the page when given none. */
export function useChooseCompany() {
  const { show, remembered } = useTopBar();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function choose(company: Company, goTo: string | null) {
    setFailed(false);
    startTransition(async () => {
      // A record just opened must not have the last word.
      await remembered();
      try {
        await chooseCompany(company.id, goTo);
      } catch (error) {
        if (!isRedirect(error)) {
          console.error(error);
          startTransition(() => setFailed(true));
        }
        return;
      }
      // The page stays, so there is no new one to say so.
      startTransition(() => show(company));
    });
  }

  /** Takes back that the last try failed, once that has been read. */
  const forget = useCallback(() => setFailed(false), []);

  return { choose, pending, failed, forget };
}

/**
 * Whether a Server Function failed only because it led to another page, which Next.js
 * is by then already going to. Left to rise, the error would build the top bar and the
 * page anew. A record among them could then remember its own company over the one chosen.
 */
function isRedirect(error: unknown): boolean {
  return (
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}
