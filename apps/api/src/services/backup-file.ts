import {
  BILL_STATUS_NAMES,
  BILL_TYPE_NAMES,
  billName,
  CANCEL_REASON_NAMES,
  formatDate,
  formatMoment,
  indianDate,
  WRITE_OFF_REASON_NAMES,
  type StockReportRow,
} from "@gasflow/shared";
import type { Backup, BackupBill, BackupCompany, BackupParty } from "./backup";
import { fileName, type DownloadedFile } from "./downloaded-file";
import { html, type Html } from "./html";

/** How the page looks, on a screen of any width and on paper. */
const STYLES = html`<style>
  body {
    max-width: 64rem;
    margin: 0 auto;
    padding: 1rem;
    background: #fff;
    color: #0f172a;
    font:
      15px/1.5 system-ui,
      sans-serif;
    /* A name is broken only when it is too long for a line of its own. */
    overflow-wrap: break-word;
  }
  h1 {
    margin: 0 0 0.75rem;
    font-size: 1.5rem;
  }
  h2 {
    margin: 2rem 0 0.5rem;
    font-size: 1.125rem;
  }
  h3 {
    margin: 1.25rem 0 0.25rem;
    font-size: 1rem;
  }
  .note {
    padding: 0.75rem 1rem;
    border: 1px solid #facc15;
    border-radius: 0.5rem;
    background: #fef9c3;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  nav a {
    display: inline-block;
    max-width: 100%;
    margin-right: 1rem;
    padding: 0.25rem 0;
    color: #1d4ed8;
  }
  .wide {
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.4rem 0.75rem 0.4rem 0;
    border-bottom: 1px solid #e2e8f0;
    text-align: left;
    vertical-align: top;
  }
  thead th {
    color: #64748b;
    font-size: 0.75rem;
    text-transform: uppercase;
  }
  tr {
    break-inside: avoid;
  }
  .count,
  .stock thead th + th,
  .customers thead th:last-child {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .below-zero {
    color: #be123c;
    font-weight: 600;
  }
  .detail,
  .notes {
    color: #64748b;
    font-weight: 400;
  }
  .tag {
    display: inline-block;
    padding: 0 0.4rem;
    border-radius: 0.25rem;
    background: #e2e8f0;
    color: #334155;
    font-size: 0.75rem;
    font-weight: 400;
  }
  .cancelled td {
    color: #64748b;
    text-decoration: line-through;
  }
  .cancelled td:first-child,
  .cancelled td:last-child {
    text-decoration: none;
  }
  /* On a phone, the counts are set closer, and each bill reads from top to bottom. */
  @media screen and (max-width: 40rem) {
    body {
      font-size: 13px;
    }
    th,
    td {
      padding-right: 0.4rem;
    }
    .bills thead {
      display: none;
    }
    .bills tr {
      display: block;
      padding: 0.5rem 0;
      border-bottom: 1px solid #e2e8f0;
    }
    .bills th,
    .bills td {
      display: block;
      padding: 0;
      border: 0;
    }
  }
</style>`;

/** A part of the page, which a link at the top leads to by its id. */
interface Part {
  id: string;
  heading: string;
  content: Html;
}

/** The backup as one page that needs nothing else, to be read with no internet. */
export function backupFile({
  shop,
  generatedAt,
  stock,
  billsFrom,
  shopBills,
  companies,
}: Backup): DownloadedFile {
  // In the order they come.
  const parts: Part[] = [
    { id: "shop", heading: "Shop stock", content: shopStock(stock) },
    { id: "shop-bills", heading: "Shop bills", content: billList(billsFrom, shopBills) },
    ...companies.map((company) => ({
      id: `company-${company.id}`,
      heading: company.name,
      content: companyRecords(billsFrom, company),
    })),
  ];
  const page = html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta
          http-equiv="Content-Security-Policy"
          content="default-src 'none'; style-src 'unsafe-inline'"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${shop.name} backup, ${formatDate(indianDate(generatedAt))}</title>
        ${STYLES}
      </head>
      <body>
        <h1>${shop.name} offline backup</h1>
        <p class="note">
          Generated on ${formatMoment(generatedAt.toISOString())} (India time). It shows the records
          as they were then, and does not change. Download a new one to see anything saved since.
        </p>
        <nav>${parts.map(({ id, heading }) => html`<a href="#${id}">${heading}</a>`)}</nav>
        ${parts.map(
          ({ id, heading, content }) =>
            html`<section id="${id}">
              <h2>${heading}</h2>
              ${content}
            </section>`,
        )}
      </body>
    </html>`;
  return {
    name: fileName([shop.name, "backup", indianDate(generatedAt)], "html"),
    text: page.text,
  };
}

function shopStock(rows: StockReportRow[]): Html {
  return table(
    "stock",
    ["Gas", "At the shop"],
    rows.map(
      ({ gas, shop }) =>
        html`<tr>
          <th scope="row">${gas.name}</th>
          ${count(shop)}
        </tr>`,
    ),
  );
}

/** What belongs to one company: its customers and their bills. */
function companyRecords(billsFrom: string, { customers, bills }: BackupCompany): Html {
  return html`<h3>Customers</h3>
    ${holders(customers)}
    <h3>Bills</h3>
    ${billList(billsFrom, bills)}`;
}

/** The customers, with what each holds. */
function holders(customers: BackupParty[]): Html {
  if (customers.length === 0) {
    return html`<p>There are no customers.</p>`;
  }
  return table(
    "customers",
    ["Name", "Cylinders held", "Total"],
    customers.map(
      ({ name, active, notes, gases, total }) =>
        html`<tr>
          <th scope="row">
            ${name} ${!active && html`<span class="tag">Inactive</span>`}
            ${notes && html`<div class="notes">${typed(notes)}</div>`}
          </th>
          <td>
            ${gases.length === 0 && "Nothing"}
            ${gases.map(
              ({ gas, quantity }) =>
                html`<div class="${quantity < 0 && "below-zero"}">${gas.name} ${quantity}</div>`,
            )}
          </td>
          ${count(total)}
        </tr>`,
    ),
  );
}

function billList(from: string, bills: BackupBill[]): Html {
  const dated = html`<p>Bills dated ${formatDate(from)} or later, the newest first.</p>`;
  return bills.length === 0
    ? html`${dated}
        <p>There are no such bills.</p>`
    : html`${dated}
      ${table("bills", ["Date", "Bill", "From and to", "Cylinders", "Notes"], bills.map(billRow))}`;
}

function billRow(bill: BackupBill): Html {
  const { type, date, status, from, to, writeOffReason, lines } = bill;
  const reason = writeOffReason && ` · ${WRITE_OFF_REASON_NAMES[writeOffReason]}`;
  return html`<tr class="${status}">
    <td>${formatDate(date)}</td>
    <th scope="row">
      ${billName(bill)}
      <div class="detail">${BILL_TYPE_NAMES[type]}${reason}</div>
      ${status === "cancelled" && html`<span class="tag">${BILL_STATUS_NAMES[status]}</span>`}
    </th>
    <td>${movement(from, to)}</td>
    <td>${lines.map(({ gas, quantity }) => html`<div>${gas} ${quantity}</div>`)}</td>
    <td>${billNotes(bill)}</td>
  </tr>`;
}

/** Whom the cylinders moved between, such as "GasFlow → City Hospital". */
function movement(from: string | null, to: string | null): string {
  // Only a write-off has nobody receiving, and cylinders that join the business
  // come from nobody.
  const received = to ?? "Written off";
  return from === null ? received : `${from} → ${received}`;
}

/** What else the bill says, and why it was cancelled if it was. */
function billNotes({ slipNumber, notes, cancelReason, cancelNotes }: BackupBill): Html[] {
  return [
    slipNumber && `Slip number: ${slipNumber}`,
    notes,
    cancelReason && `Cancelled: ${CANCEL_REASON_NAMES[cancelReason]}`,
    cancelNotes,
  ].flatMap((note) => (note ? [html`<div>${typed(note)}</div>`] : []));
}

/** Text kept on the lines it was typed on. */
function typed(text: string) {
  return text.split("\n").map((line, index) => [index > 0 && html`<br />`, line]);
}

/** A table of one of the kinds the styles tell apart. */
function table(kind: "stock" | "customers" | "bills", headings: string[], rows: Html[]): Html {
  // A table too wide for the screen scrolls by itself.
  return html`<div class="wide">
    <table class="${kind}">
      <thead>
        <tr>
          ${headings.map((heading) => html`<th scope="col">${heading}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>`;
}

/** A count of cylinders, in red when there are fewer than none. */
function count(quantity: number): Html {
  return html`<td class="${quantity < 0 ? "count below-zero" : "count"}">${quantity}</td>`;
}
