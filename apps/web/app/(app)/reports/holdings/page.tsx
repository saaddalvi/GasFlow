import { auth } from "@clerk/nextjs/server";
import {
  checkInput,
  stockCardQuerySchema,
  PARTY_TYPE_NAMES,
  type StockCard,
} from "@gasflow/shared";
import type { Metadata } from "next";
import { InCompany } from "@/components/current-company";
import { Link } from "@/components/link";
import { buttonStyles } from "@/components/button-styles";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { LogoMark } from "@/components/logo-mark";
import { PageHeading } from "@/components/page-heading";
import { NoRecords } from "@/components/report-day";
import { fetchParty, fetchStockCard, orNull } from "@/lib/api";
import { formatDate } from "@/lib/dates";
import { partyPath, STOCK_CARD_PATH, stockCardPath } from "@/lib/routes";
import { stockCardSearch } from "@/lib/stock-card-search";
import { loadCompany } from "../../load-company";
import { CardFilters } from "./card-filters";
import { CardTables } from "./card-tables";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Stock card · GasFlow",
};

export default async function StockCardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await auth.protect();
  const params = await searchParams;
  const asked = checkInput(stockCardQuerySchema, params);
  const query = asked.data;
  const [answer, asksAbout] = await Promise.all([
    query ? orNull(fetchStockCard(query)) : null,
    // Undefined when nobody is asked about, or there is no such party.
    typeof params.partyId === "string" ? orNull(fetchParty(params.partyId)) : undefined,
  ]);
  const card = answer?.card;
  // There is nothing to put on paper or in a file before the records begin.
  const recorded = Boolean(card?.startDate && card.to >= card.startDate);
  // The picker keeps whoever was asked about, even when there is no card to show.
  const party = card?.party ?? asksAbout;
  // A card is of its party's company, whichever the address names. Without one, the
  // address says whose customers are offered.
  const inCompany =
    asksAbout === undefined
      ? await loadCompany(STOCK_CARD_PATH, searchParams)
      : {
          companyId: asksAbout?.company.id,
          company: asksAbout?.company ?? null,
          instead: undefined,
        };
  if (inCompany.instead) {
    return inCompany.instead;
  }
  const { companyId, company } = inCompany;

  return (
    <InCompany companyId={companyId} company={company} record={asksAbout?.id}>
      <div className="space-y-6">
        {/* A card is wider than it is tall. */}
        <style>{"@page { size: landscape; margin: 12mm; }"}</style>
        <div className="print:hidden">
          <PageHeading
            title="Stock card"
            subtitle={card ? <Described card={card} /> : "One party's cylinders over time."}
          >
            {query && card && (
              <div className="flex flex-wrap gap-2">
                <Link
                  href={
                    query.full
                      ? stockCardPath(card.party.id)
                      : `${STOCK_CARD_PATH}?${stockCardSearch({
                          partyId: card.party.id,
                          full: true,
                        })}`
                  }
                  className={buttonStyles.secondary}
                >
                  {query.full ? "This financial year" : "Full history"}
                </Link>
                {recorded && (
                  <>
                    {/* A plain link, so that nothing fetches the file before it is asked for. */}
                    <a
                      href={`${STOCK_CARD_PATH}/csv?${stockCardSearch(query)}`}
                      download
                      className={buttonStyles.secondary}
                    >
                      Download CSV
                    </a>
                    <PrintButton />
                  </>
                )}
              </div>
            )}
          </PageHeading>
        </div>
        {companyId ? (
          <CardFilters
            key={`${companyId} ${query ? stockCardSearch(query) : ""}`}
            companyId={companyId}
            party={party ? { id: party.id, name: party.name } : null}
            // Left blank unless asked for, so that a new last date brings its own year.
            from={query?.full ? card?.from : query?.from}
            to={card?.to ?? query?.to}
          />
        ) : (
          <div className="print:hidden">
            <LoadError>
              The customers could not be loaded. Check that the API is running, then reload the
              page.
            </LoadError>
          </div>
        )}
        {params.partyId === undefined ? (
          <EmptyState>Choose a customer to see their stock card.</EmptyState>
        ) : asked.problem !== undefined ? (
          <EmptyState>{asked.problem}</EmptyState>
        ) : !answer ? (
          <LoadError>
            The stock card could not be loaded. Check that the API is running, then reload the page.
          </LoadError>
        ) : !answer.card ? (
          <EmptyState>{answer.refusal}</EmptyState>
        ) : (
          <Statement card={answer.card} />
        )}
      </div>
    </InCompany>
  );
}

/** Whose card it is and over which dates. */
function Described({ card: { party, from, to } }: { card: StockCard }) {
  return (
    <>
      <Link href={partyPath(party.id)} className="text-brand-700 wrap-anywhere hover:underline">
        {party.name}
      </Link>{" "}
      · {PARTY_TYPE_NAMES[party.type]} · {formatDate(from)} to {formatDate(to)}
    </>
  );
}

/** The card itself, which is all that is printed, under the company's name and the app's mark. */
function Statement({ card }: { card: StockCard }) {
  const { startDate, from, to, party, gases } = card;
  if (!startDate || to < startDate) {
    return <NoRecords startDate={startDate} />;
  }
  return (
    <>
      <header className="hidden space-y-2 print:block">
        <p className="flex items-center gap-2">
          <LogoMark />
          <span className="text-lg font-semibold">{party.company.name}</span>
        </p>
        <h1 className="text-xl font-semibold">Stock card: {party.name}</h1>
        <p className="text-sm">
          {PARTY_TYPE_NAMES[party.type]} · {formatDate(from)} to {formatDate(to)}
        </p>
      </header>
      {gases.length === 0 ? (
        <EmptyState>
          {party.name} held no cylinders and had none move from {formatDate(from)} to{" "}
          {formatDate(to)}.
        </EmptyState>
      ) : (
        <CardTables card={card} />
      )}
    </>
  );
}
