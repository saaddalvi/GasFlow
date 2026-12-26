"use client";

import { SignOutButton } from "@clerk/nextjs";
import { BACKUP_DAYS_OF_BILLS, type Company } from "@gasflow/shared";
import { usePathname } from "next/navigation";
import { useId } from "react";
import {
  BACKUP_PATH,
  BALANCE_REGISTER_PATH,
  BILLS_PATH,
  COMPANIES_PATH,
  DASHBOARD_PATH,
  DAY_LEDGER_PATH,
  GASES_PATH,
  OPENING_STOCK_PATH,
  PARTIES_PATH,
  SIGN_IN_PATH,
  STOCK_CARD_PATH,
  STOCK_REPORT_PATH,
} from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";
import { CompanyMenu } from "./company-menu";
import { Link } from "./link";
import { LogoMark } from "./logo-mark";
import { Chevron, useMenu } from "./menu";

interface NavLink {
  href: string;
  label: string;
}

const LINKS: (NavLink & { adminOnly?: boolean })[] = [
  { href: DASHBOARD_PATH, label: "Dashboard" },
  { href: BILLS_PATH, label: "Bills" },
  { href: PARTIES_PATH, label: "Parties" },
  { href: GASES_PATH, label: "Gases" },
  { href: OPENING_STOCK_PATH, label: "Opening stock" },
  { href: "/staff", label: "Staff", adminOnly: true },
];

const REPORT_LINKS: NavLink[] = [
  { href: STOCK_REPORT_PATH, label: "Stock" },
  { href: DAY_LEDGER_PATH, label: "Day ledger" },
  { href: BALANCE_REGISTER_PATH, label: "Balance register" },
  { href: STOCK_CARD_PATH, label: "Stock card" },
];

export function NavBar({
  shopName,
  companies,
  staffName,
  isAdmin = false,
}: {
  shopName: string;
  /** Null when they could not be loaded. */
  companies: Company[] | null;
  staffName?: string;
  isAdmin?: boolean;
}) {
  // The company menu has the way to the Companies page once there is a menu.
  const hasCompanyMenu = (useLastGiven(companies)?.length ?? 0) > 1;
  const offersCompanies = isAdmin && !hasCompanyMenu;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 lg:gap-6">
        <Link
          href={DASHBOARD_PATH}
          className="flex shrink-0 items-center gap-2 lg:min-w-0 lg:shrink"
        >
          <LogoMark />
          {/* A narrow screen has room for the company alone. */}
          <span className="truncate font-semibold max-sm:sr-only">{shopName}</span>
        </Link>
        <CompanyMenu companies={companies} isAdmin={isAdmin} />
        <nav aria-label="Main" className="hidden gap-1 lg:flex">
          <RowOfLinks isAdmin={isAdmin} />
        </nav>
        <AccountMenu staffName={staffName} offersCompanies={offersCompanies} />
        <CollapsedMenu staffName={staffName} isAdmin={isAdmin} offersCompanies={offersCompanies} />
      </div>
    </header>
  );
}

/** The links this person may see, and the address of the one for the current page. */
function useNavLinks(isAdmin: boolean) {
  const pathname = usePathname();
  // A link stays marked on the pages under it, unless another link is closer.
  const current = [...LINKS, ...REPORT_LINKS]
    .map((link) => link.href)
    .filter(
      (href) => pathname === href || (href !== DASHBOARD_PATH && pathname.startsWith(`${href}/`)),
    )
    .sort((a, b) => b.length - a.length)[0];
  return { links: LINKS.filter((link) => isAdmin || !link.adminOnly), current };
}

/** The navigation in a row, with the reports behind one name, on a wider screen. */
function RowOfLinks({ isAdmin }: { isAdmin: boolean }) {
  const { links, current } = useNavLinks(isAdmin);
  return (
    <>
      {links.map((link) => (
        <PageLink key={link.href} link={link} current={current} />
      ))}
      <ReportsMenu current={current} />
    </>
  );
}

/** The navigation as a list in two named groups, for the menu of a narrower screen. */
function ListOfLinks({ isAdmin }: { isAdmin: boolean }) {
  const { links, current } = useNavLinks(isAdmin);
  return (
    <>
      <LinkGroup label="Operational" links={links} current={current} />
      <LinkGroup label="Reporting" links={REPORT_LINKS} current={current} />
    </>
  );
}

function linkStyles(active: boolean): string {
  return `rounded-md px-3 py-2 text-sm lg:px-2 xl:px-3 ${
    active ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600 hover:bg-slate-100"
  }`;
}

/** A link to a page, marked when it is the current one. */
function PageLink({ link: { href, label }, current }: { link: NavLink; current?: string }) {
  const active = href === current;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={linkStyles(active)}>
      {label}
    </Link>
  );
}

function ReportsMenu({ current }: { current?: string }) {
  const { ref, closeOnLink } = useMenu();
  const active = REPORT_LINKS.some((link) => link.href === current);

  return (
    <details ref={ref} className="relative">
      <summary
        className={`flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden ${linkStyles(active)}`}
      >
        Reports
        <Chevron />
      </summary>
      <div
        className="absolute left-0 top-full mt-2 flex w-48 flex-col gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        onClick={closeOnLink}
      >
        {REPORT_LINKS.map((link) => (
          <PageLink key={link.href} link={link} current={current} />
        ))}
      </div>
    </details>
  );
}

/** Links listed under one name. */
function LinkGroup({
  label,
  links,
  current,
}: {
  label: string;
  links: NavLink[];
  current?: string;
}) {
  const headingId = useId();

  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-1">
      <p
        id={headingId}
        className="px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
      >
        {label}
      </p>
      {links.map((link) => (
        <PageLink key={link.href} link={link} current={current} />
      ))}
    </div>
  );
}

/** The backup, sign out and the like, behind the staff member's name, on a wider screen. */
function AccountMenu({
  staffName,
  offersCompanies,
}: {
  staffName?: string;
  offersCompanies: boolean;
}) {
  const { ref, closeOnLink } = useMenu();

  return (
    <details ref={ref} className="relative ml-auto hidden lg:block">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
        <span className="max-w-48 truncate">{staffName ?? "Account"}</span>
        <Chevron />
      </summary>
      <div
        className="absolute right-0 top-full mt-2 w-64 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        onClick={closeOnLink}
      >
        {offersCompanies && <CompaniesLink />}
        <BackupDownload />
        <SignOut />
      </div>
    </details>
  );
}

/** The whole navigation, the backup and sign out, behind one button on a narrower screen. */
function CollapsedMenu({
  staffName,
  isAdmin,
  offersCompanies,
}: {
  staffName?: string;
  isAdmin: boolean;
  offersCompanies: boolean;
}) {
  const { ref, closeOnLink } = useMenu();

  return (
    <details ref={ref} className="ml-auto lg:hidden">
      <summary
        aria-label="Menu"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 stroke-current stroke-2">
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
      </summary>
      {/* Scrolls by itself if it is taller than the screen, because the header stays put. */}
      <div className="absolute inset-x-0 top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-slate-200 bg-white p-4 shadow-lg">
        <nav aria-label="Main" className="flex flex-col gap-3" onClick={closeOnLink}>
          <ListOfLinks isAdmin={isAdmin} />
        </nav>
        <div className="mt-3 border-t border-slate-100 pt-3" onClick={closeOnLink}>
          {staffName && (
            <p className="mb-1 px-3 text-sm text-slate-500">Signed in as {staffName}</p>
          )}
          {offersCompanies && <CompaniesLink />}
          <BackupDownload />
          <SignOut />
        </div>
      </div>
    </details>
  );
}

/** The way to the Companies page while there is no company menu to have it. */
function CompaniesLink() {
  const active = usePathname() === COMPANIES_PATH;
  return (
    <Link
      href={COMPANIES_PATH}
      aria-current={active ? "page" : undefined}
      className="block rounded-md px-3 py-3 text-sm text-slate-600 hover:bg-slate-100"
    >
      Companies
    </Link>
  );
}

/** Downloads the file staff keep for looking things up with no internet. */
function BackupDownload() {
  return (
    // A plain link, so that nothing fetches the file before it is asked for.
    <a
      href={BACKUP_PATH}
      download
      className="block rounded-md px-3 py-3 text-sm text-slate-600 hover:bg-slate-100"
    >
      Offline backup
      <span className="block text-xs text-slate-500">
        One file with every party’s holdings and the last {BACKUP_DAYS_OF_BILLS} days of bills.
        Opens with no internet.
      </span>
    </a>
  );
}

function SignOut() {
  return (
    <SignOutButton redirectUrl={SIGN_IN_PATH}>
      <button
        type="button"
        className="w-full rounded-md px-3 py-3 text-left text-sm text-slate-600 hover:bg-slate-100"
      >
        Sign out
      </button>
    </SignOutButton>
  );
}
