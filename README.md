# GasFlow

A staff-only web app that tracks where a gas agency's cylinders are: at the shop,
or with customers.

- What it does and why: [the spec](.scratch/gasflow/spec.md), as changed by the later
  specs [challan-returns](.scratch/challan-returns/spec.md),
  [paper-refiller](.scratch/paper-refiller/spec.md) and
  [companies](.scratch/companies/spec.md)
- The words used for things: [GLOSSARY.md](GLOSSARY.md)
- Decisions that are costly to reverse: [docs/adr/](docs/adr/)

## What you need

- [Node.js](https://nodejs.org) 24 (the version in `.nvmrc`)
- [pnpm](https://pnpm.io) 11: `npm install --global pnpm@11`
- [Docker](https://www.docker.com) with Docker Compose, for the local Postgres
- The publishable and secret keys of the GasFlow application in
  [Clerk](https://dashboard.clerk.com), from its project owner

## First run

From a fresh checkout:

```sh
cp .env.example .env   # then add the two Clerk keys; the rest works as it is
pnpm install
pnpm db:up             # starts Postgres and waits until it is ready
pnpm db:migrate        # creates or updates the tables
pnpm db:seed           # adds the first company, the shop and the starting gases
pnpm dev               # starts the API and the web app
```

Then open <http://localhost:3000> and sign in. If nobody has an account yet,
[create the first admin](#create-the-first-admin). The page after sign-in is the
dashboard, which the web app reads from the API on <http://localhost:4000>.

Before opening stock can be entered, an admin sets the start date once, on the
**Opening stock** page. The app offers no way to change it.

If a port is already taken, change it in `.env`:

| Port in use    | Settings to change                                   |
| -------------- | ---------------------------------------------------- |
| 3000, web app  | `PORT`                                               |
| 4000, API      | `API_PORT` and `API_URL`                             |
| 5433, Postgres | `POSTGRES_PORT`, `DATABASE_URL`, `TEST_DATABASE_URL` |

After pulling new changes, run `pnpm install` and `pnpm db:migrate` again.

## Staff sign-in

Only staff can use the app. They sign in with a username and password, and there
is no sign-up: every page but `/sign-in` sends a signed-out visitor there, and the
API answers `401` to any request without a valid session token.

The Clerk application must be set up as in the spec's
[Clerk setup](.scratch/gasflow/spec.md#clerk-setup) section. The development
instance already is.

### Create the first admin

Do this once for each Clerk instance, in the
[Clerk dashboard](https://dashboard.clerk.com):

1. Open the GasFlow application and choose the instance (development or
   production).
2. Under **Users**, choose **Create user** and fill in:
   - first and last name, which bills will show;
   - a username of at least 4 characters;
   - a password of at least 8 characters;
   - **an email address the admin can read**. This is the recovery email, without
     which a forgotten admin password can only be reset from the dashboard.
3. Open the new user. Under **Metadata**, edit **Public** to the following and
   save:

   ```json
   { "role": "admin" }
   ```

4. Sign in to the app with that username and password.

An admin who forgets the password enters their username on the sign-in page,
chooses **Forgot password?** and follows the code sent to the recovery email.

### Manage staff

Everyone else is added in the app. Admins have a **Staff** screen, where they can:

- add a staff member with a name, username and starting password;
- set a new password for someone who has forgotten theirs. There are no email
  invitations or resets for staff, so tell them the password yourself;
- remove someone's access. This deletes their Clerk account and cannot be undone;
  their name stays in the app;
- make someone an admin, which asks for their recovery email, or change an
  admin's recovery email;
- remove the admin role, which also removes the recovery email.

The app does not let admins remove their own access or admin role, so that nobody
locks the agency out by mistake. A recovery email entered here is trusted without
sending a code to it, so check the spelling.

## Tests

With Postgres running (`pnpm db:up`):

```sh
pnpm test
```

The API's tests send requests to it in process, against the real Postgres database
named in `TEST_DATABASE_URL`. It is created if missing and **emptied before every
test**, then seeded, so each test starts from the same data. Its name must end in
`_test`, which protects your development data.

The web app has tests of its own, in `apps/web/test`, for how it works out which company
a page is for, where a switch leads, when switching asks about unsaved entries, the top bar's
company, the Companies page, and moving a party. Those with screens run the real ones in
jsdom, with the Server Functions, the router and the API replaced. They need no database. The
rest of its screens are checked by hand.

To run one file, or to rerun on changes:

```sh
pnpm --filter @gasflow/api run test test/gases.test.ts
pnpm --filter @gasflow/api run test:watch
```

`pnpm check` runs formatting, lint, type checks and tests, which CI also runs
before building the app. `pnpm format` fixes formatting.

## Layout

| Path              | Holds                                                      |
| ----------------- | ---------------------------------------------------------- |
| `apps/web`        | Next.js web app (App Router, TypeScript, Tailwind)         |
| `apps/api`        | Fastify API, Prisma schema and migrations, seed, API tests |
| `packages/shared` | Zod schemas used by both apps                              |

In the API:

- Routes (`src/routes`) handle HTTP; the work is done in `src/services`.
- The current time comes only from the `Clock` in `src/clock.ts`. "Today" is the
  date in Indian Standard Time, from `today()` in the same file.
- Accounts and sign-in go only through the `IdentityProvider` in
  `src/identity.ts`; the real one is `src/clerk-identity.ts`.
- Only the bill ledger, `src/services/ledger.ts`, changes bills and
  allocations. Each of its operations checks the rules and writes in one
  transaction. One that creates an allocation, or corrects or cancels a bill,
  locks the customer (or whichever party the bill names) before reading what is
  matched, so that two saves cannot use the same pending cylinders, or return or
  write off against a bill as it changes. Correcting and cancelling lock the bill first,
  because a correction can change whom it names; a change of party locks both,
  in the order of their ids. Matching a return locks the challan it is written on first,
  as correcting that can change the return's customer. Challan numbers may repeat
  ([ADR 0004](docs/adr/0004-challan-numbers-may-repeat.md)).
- A form for a new bill sends a `submissionId` with every try, and the API saves each
  once, so that pressing Save again after a lost answer makes no second bill. A form for a
  correction sends `correctionsSeen`, and is refused if the bill has been corrected since
  the form opened. Keep both as they were when the form opened: the page loads again after
  every try.
- Bills are never deleted, and a cancelled one is never posted again. Everything
  that counts cylinders reads posted bills only. A correction changes the bill in
  place and keeps what it said before in `bill_revisions`, which nothing counts.
- New bill enters dispatch bills only. Admins add or write off cylinders on the
  separate **Add or write off cylinders** page (`/bills/add-or-write-off`). Who may enter
  a type of bill is decided by `whyNotEnter`
  in `packages/shared`, who may cancel or correct a bill by `whyNotCancel` and
  `whyNotCorrect`, and whether anyone can correct it by `whyUncorrectable`. The
  screens ask these too, so that they offer nothing the API would refuse.
- Bills carry no fill state: a line is a gas and a quantity, and the shop is one
  count per gas. Cylinders added to the business come from nobody, and those written off go
  to nobody. Reports count only what the shop and customers
  gain and lose, so neither side outside the business ever shows. Cylinders away at
  the refiller count as at the shop, since the refiller trade stays on paper.
- A write-off from the shop is a bill like the others. One from a
  customer clears pending on a bill, so it is entered at
  `/api/customer-write-offs`, is matched as a return is, and is never corrected.
- The offline backup, `GET /api/backup`, is one HTML page that needs nothing
  else. It covers every company, so it takes none: the shop's stock and bills come
  first, then each company's customers and bills. Write it with the `html` tag in `src/services/html.ts`, which shows
  anything put into it as text, never as markup.
- Reports only read. They work every figure out from posted bills, and no stock
  count is stored. Pending cylinders are likewise worked out, by
  `src/services/pending.ts`, from the allocations of posted returns and
  write-offs. Unmatched
  ones are whatever a return's lines hold beyond their allocations, worked out
  by `src/services/unmatched.ts`. Whether pending ones are overdue is worked out
  as they are read, against the limit in `src/services/overdue-limit.ts`, so a
  new limit shows at once.
- A calendar date is text such as `2026-11-26`; `src/database-date.ts` converts
  it for the database.
- To turn a request down, throw a `Refusal` from `src/refusal.ts` with the status
  and a message fit to show the person, or a `BlockedRefusal` to name the bills
  that stand in the way. Check request bodies and query strings
  with `parseRequest`. The forms check what was typed against the same schemas
  first, with `checkInput` from `packages/shared`.
- Parties and gases are never deleted: they are made inactive (a gas is
  "retired"), and their lists leave them out unless asked. Anything that offers
  them on a new entry must ask for the default list.
- Every customer belongs to one company, and all companies share the one shop
  ([ADR 0005](docs/adr/0005-companies-share-one-shop.md)). Only the party stores its
  company: the shop's is null, which a database check holds it to. A bill's company is
  worked out from the customer it names, on either side. One that names no customer,
  such as cylinders added to the shop, is a **shop bill** and has none. A bill's response
  carries its company at the top level only, never in the content or parties that
  corrections store, or bills already corrected would stop opening.
- Everyone may read the companies and work in any of them; only admins change them. One
  with any party, active or not, cannot be deleted, nor can the last one. The first,
  "Company A", is made by the migration, and by the seed if there is none. The Companies
  page (`/companies`) is linked from the company menu, or from the account menu while there
  is only one company and so no menu.
- Any staff member may move a party to another company until a bill names it, cancelled ones
  included. The check runs while the party is locked, as every save of a bill locks it too.
- A list or report of one company requires `companyId`: without it the answer is a 400,
  never every company's records, and an unknown one is a 404 (`refuseUnknownCompany`).
- Pending returns, unmatched returns and the balance register cover one company. A stock
  card is asked for by party, so it takes no company: it carries the customer's, whose
  name heads the printed card and the CSV file. The overdue limit is one for all.
- The dashboard's activity covers one company, and its count of bills entered is asked for
  as the bill list it links to is, so the two agree. Its cylinder figures and the stock
  report count the shop, the company's customers, every other company's as one number
  (`otherCompanies`), and all of them in the total. The web app shows that number only when
  there is more than one company. The day ledger and the shop's counts below zero cover the
  whole shop, so the ledger takes no company.
- The bill list and opening stock also cover the shop, so every company lists the shop
  bills, unless the list is narrowed to a party. A shop bill is one with no customer on
  either side: the shop being on one side is not enough, as it is on every dispatch.
- A correction cannot move a bill to another company's customer, whatever is matched to it.
- In the web app, the address says which company a page is for, as `companyId`, so a tab
  stays in its company whatever another tab does. `lib/company-address.ts` lists the pages
  that carry one. Such a page starts with `loadCompany`, which sends an address without a
  company on to the one that has it, or asks staff to choose. One that shows a list or report
  of the company starts with `loadCompanyWith` instead, which asks for both at once, so that
  the page does not wait for one and then the other. The page then hands the id to
  its forms and pickers, which never work one out themselves, and keys them by it, so that
  they start afresh in another company. A page about one record takes the record's company
  instead.
- The `company` cookie holds only the company chosen last, for an address that names none.
  Switching sets it, and so does opening a bill, party or stock card, once.
- Wrap a page of a company, or of a record, in `InCompany`, which shows the company in the
  top bar. Link with `components/link.tsx` and `components/search-form.tsx`, never with
  `next/link` or `next/form`, which lint refuses: theirs would leave the page's company.
  `InCompany` also loads the top bar again when the page knows of a company that was added,
  renamed or deleted elsewhere, so hand it all that `loadCompany` gives.
- Build forms with `ActionForm` or `ActionDialog`, which report unsaved entries, so that
  switching company asks before losing them. They compare the form's fields with how they
  opened, so anything chosen has to show in a field.
- Tests replace the clock and the identity provider, and nothing else, with the
  stand-ins in `test/support`.
- `src/auth.ts` requires sign-in for every request and puts the person in
  `request.staff`. Limit a route to admins with `{ onRequest: adminOnly }`.

## Changing the database

Edit `apps/api/prisma/schema.prisma`, then create and apply a migration:

```sh
pnpm --filter @gasflow/api run db:migrate:new --name what_changed
pnpm --filter @gasflow/api run db:generate
```

Commit the new folder under `apps/api/prisma/migrations`.

## Deploying

| Part     | Host               | Region    | Set up by              |
| -------- | ------------------ | --------- | ---------------------- |
| Web app  | Vercel, Hobby plan | Singapore | `apps/web/vercel.json` |
| API      | Render, free plan  | Singapore | `render.yaml`          |
| Database | Neon               | Singapore | the Neon console       |

Vercel's Hobby plan permits only
[personal or non-commercial use](https://vercel.com/legal/terms).

Until there is a domain, use the keys of Clerk's **development** instance, as a
production instance needs a domain you own. That makes the deployment a trial:
do not enter real records. Anyone can reach its sign-in page, so first give every
account there a strong password that is used nowhere else.

Enter keys and connection strings only in the hosts' settings. Never commit them.

### First deployment

The hosts build from GitHub, so push these files first.

1. **Neon:** create a project in AWS Singapore with Postgres 17 or 18 (local
   development and CI use 17). Copy its **direct** connection string, the one
   without `-pooler` in the host name. For a database made through Vercel, that
   is `DATABASE_URL_UNPOOLED`, under **Storage**. Do not connect the database to
   the web project, which has no use for it.
2. **Render:** choose **New**, then **Blueprint**, and connect the repository. Do
   not create a **Web Service** by hand, which starts on a paid plan. When asked,
   give `DATABASE_URL` (from Neon) and `CLERK_SECRET_KEY`, and leave
   `CLERK_AUTHORIZED_PARTIES` empty. The first build creates the tables, the
   first company, the shop and the starting gases. Note the service's address, which starts `https://`
   and ends `.onrender.com`.
3. **Vercel:** import the repository with **Root Directory** `apps/web`, and skip
   the Clerk integration it offers. Add these variables:

   | Variable                             | Value                                                                    |
   | ------------------------------------ | ------------------------------------------------------------------------ |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`  | from Clerk                                                               |
   | `CLERK_SECRET_KEY`                   | from Clerk                                                               |
   | `API_URL`                            | the Render service's `https://` address, not its ID, which starts `srv-` |
   | `NEXT_PUBLIC_CLERK_KEYLESS_DISABLED` | `true`                                                                   |
   | `ENABLE_EXPERIMENTAL_COREPACK`       | `1`, for the pinned pnpm                                                 |

   In the project's **Settings**, under **Build and Deployment**, set **Node.js
   Version** to 24.x and save. Then deploy. A change to a variable or a setting
   takes effect only on the next deployment.

4. **Render:** set `CLERK_AUTHORIZED_PARTIES` to the address people will use for
   the web app, such as `https://gasflow.vercel.app`, with no `/` at the end. The
   API then refuses sign-ins made at any other address.
5. Sign in. If the Clerk instance has no admin,
   [create the first admin](#create-the-first-admin). If the dashboard says its
   figures could not be loaded, the web app's logs in Vercel say why.

### Later deployments

A push to `main` deploys both. Render waits for CI to pass; Vercel does not, so
for a few minutes the web app can be ahead of the API.

Render's build applies new migrations and runs the seed. The database changes
before the new API takes over, so a migration must not break the version still
running.

### Waking the API

Render's free plan
[stops the API](https://render.com/docs/free) after 15 minutes without requests
and takes about a minute to start it again. The first page after a quiet spell is
slow, and may fail.

## Stopping

`Ctrl+C` stops the apps. `pnpm db:down` stops Postgres and keeps its data;
`docker compose down --volumes` deletes the data too.
