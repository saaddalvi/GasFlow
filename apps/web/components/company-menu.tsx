"use client";

import type { Company } from "@gasflow/shared";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { whereSwitchingGoes } from "@/lib/company-address";
import { COMPANIES_PATH } from "@/lib/routes";
import { useLastGiven } from "@/lib/use-last-given";
import { ActionDialog, type ActionDialogHandle } from "./action-dialog";
import { useChooseCompany, useShownCompany } from "./current-company";
import { Link } from "./link";
import { Chevron, useMenu } from "./menu";
import { useAnySaving, useAnyUnsaved } from "./unsaved-entries";

/** The company of the page on screen and, when there are others, the way to switch. */
export function CompanyMenu({
  companies: given,
  isAdmin = false,
}: {
  companies: Company[] | null;
  /** Whether to offer the page where companies are managed. */
  isAdmin?: boolean;
}) {
  const companies = useLastGiven(given);
  const router = useRouter();
  const pathname = usePathname();
  const { ref, close, closeOnLink } = useMenu();
  const { choose, pending, failed, forget } = useChooseCompany();
  const shown = useShownCompany();
  const anyUnsaved = useAnyUnsaved();
  const saving = useAnySaving();
  // The company that was chosen when the question was last asked.
  const [asked, setAsked] = useState<Company>();
  const question = useRef<ActionDialogHandle>(null);
  // By its name as it is now, which may have changed since the page loaded.
  const name = companies?.find(({ id }) => id === shown?.id)?.name ?? shown?.name;

  // Choosing closed the menu, which has to be open for the reason to be seen.
  useEffect(() => {
    if (failed) ref.current?.setAttribute("open", "");
  }, [failed, ref]);

  // Going back, say, leaves nothing to ask about.
  useEffect(() => question.current?.close(), [pathname]);

  // The layout is not rendered again from page to page, so without this a list that
  // could not be loaded would stay missing. Each page asks once.
  const missing = companies === null;
  useEffect(() => {
    if (missing) router.refresh();
  }, [missing, pathname, router]);

  if (!companies || companies.length < 2) {
    return name ? (
      <p
        title={name}
        className="min-w-0 truncate text-sm font-medium text-slate-600 lg:max-w-40 xl:max-w-48"
      >
        <span className="sr-only">Company: </span>
        {name}
      </p>
    ) : null;
  }

  function switchTo(company: Company) {
    close();
    if (company.id === shown?.id) return;
    // A page that stays keeps what is on it.
    if (whereSwitching(company) !== null && anyUnsaved()) {
      setAsked(company);
      question.current?.open();
    } else {
      choose(company, whereSwitching(company));
    }
  }

  return (
    // On a narrow screen the list hangs from the header, to have its whole width.
    <div className="min-w-0 lg:relative">
      <details
        ref={ref}
        onToggle={(event) => {
          if (!event.currentTarget.open) forget();
        }}
      >
        <summary
          title={name}
          aria-busy={pending || saving}
          className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 lg:min-h-9 lg:px-2 xl:px-3 [&::-webkit-details-marker]:hidden"
        >
          <span className="sr-only">Company: </span>
          <span className="min-w-0 truncate lg:max-w-28 xl:max-w-48">
            {name ?? "Choose company"}
          </span>
          <Chevron />
        </summary>
        {/* Scrolls by itself if it is taller than the screen, because the header stays put. */}
        <div className="absolute inset-x-4 top-full mt-1 max-h-[calc(100dvh-5rem)] lg:inset-x-auto lg:left-0 lg:mt-2 lg:w-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          {failed && (
            <p role="alert" className="mb-1 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
              The company could not be switched. Check your connection and try again.
            </p>
          )}
          <ul className="space-y-1">
            {companies.map((company) => {
              const current = company.id === shown?.id;
              return (
                <li key={company.id}>
                  <button
                    type="button"
                    aria-current={current ? "true" : undefined}
                    // Going on to what was just saved would undo a switch made meanwhile.
                    disabled={pending || saving}
                    onClick={() => switchTo(company)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-3 text-left text-sm disabled:opacity-60 lg:py-2 ${
                      current
                        ? "bg-brand-50 font-medium text-brand-700"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span className="min-w-0 wrap-anywhere">{company.name}</span>
                    {current && <Tick />}
                  </button>
                </li>
              );
            })}
          </ul>
          {isAdmin && (
            <div className="mt-1 border-t border-slate-100 pt-1" onClick={closeOnLink}>
              <Link
                href={COMPANIES_PATH}
                aria-current={pathname === COMPANIES_PATH ? "page" : undefined}
                className="block rounded-md px-3 py-3 text-sm text-slate-600 hover:bg-slate-100 lg:py-2"
              >
                Manage companies
              </Link>
            </div>
          )}
        </div>
      </details>
      <ActionDialog
        ref={question}
        title="Discard what you entered?"
        description={`What you entered on this page has not been saved, and is lost if you switch to ${asked?.name}.`}
        submitLabel="Discard and switch"
        cancelLabel="Stay here"
        danger
        action={() => {
          // The question is only asked once there is a company chosen.
          choose(asked!, whereSwitching(asked!));
          return Promise.resolve({});
        }}
      />
    </div>
  );
}

/** Where switching to a company leads from the page on screen. Null to stay. */
function whereSwitching(company: Company): string | null {
  return whereSwitchingGoes(window.location.pathname, company.id);
}

function Tick() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4 shrink-0 fill-none stroke-current"
    >
      <path d="m5 12 5 5 9-10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
