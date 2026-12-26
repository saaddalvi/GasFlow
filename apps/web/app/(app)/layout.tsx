import { auth } from "@clerk/nextjs/server";
import { CurrentCompanyProvider } from "@/components/current-company";
import { NavBar } from "@/components/nav-bar";
import { UnsavedEntriesProvider } from "@/components/unsaved-entries";
import { fetchCompanies, fetchMe, fetchShop, orNull } from "@/lib/api";
import { rememberedCompanyId } from "@/lib/remembered-company";
import { whichCompany } from "@/lib/which-company";

/** The frame around every page a signed-in staff member sees. */
export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await auth.protect();
  const [shop, me, listed, remembered] = await Promise.all([
    orNull(fetchShop()),
    orNull(fetchMe()),
    orNull(fetchCompanies()),
    rememberedCompanyId(),
  ]);
  const companies = listed?.map(({ id, name }) => ({ id, name })) ?? null;

  return (
    <CurrentCompanyProvider
      companies={companies}
      initial={whichCompany(companies ?? [], { remembered }).sendOnTo ?? null}
    >
      <UnsavedEntriesProvider>
        <NavBar
          shopName={shop?.name ?? "GasFlow"}
          companies={companies}
          staffName={me?.displayName}
          isAdmin={me?.isAdmin}
        />
        <main className="mx-auto max-w-6xl px-4 py-6 print:max-w-none print:p-0">{children}</main>
      </UnsavedEntriesProvider>
    </CurrentCompanyProvider>
  );
}
