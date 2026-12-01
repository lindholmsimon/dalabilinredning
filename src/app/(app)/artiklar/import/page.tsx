import { requireAccess } from "@/lib/access";
import { PageHeader } from "@/components/app/page-header";
import { createClient } from "@/lib/supabase/server";
import { ImportClient } from "./import-client";

export const metadata = { title: "Importera artiklar" };

export default async function ImportPage() {
  const access = await requireAccess("articles.manage");
  const supabase = await createClient();
  const { data } = await supabase.from("articles").select("article_number");
  return (
    <>
      <PageHeader back={{ href: "/artiklar", label: "Artikelregister" }} title="Importera artiklar" description="Excel (.xlsx) eller CSV. Befintliga artikelnummer uppdateras, nya skapas. Du ser en förhandsgranskning innan något sparas." />
      <ImportClient existing={(data ?? []).map((a) => a.article_number.toLowerCase())} canViewCosts={access.can_view_costs} />
    </>
  );
}
