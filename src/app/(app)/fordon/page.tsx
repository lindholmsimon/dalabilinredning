import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { VehicleBrowser, type BrandNode } from "./vehicle-browser";

export const metadata = { title: "Fordonsdatabas" };

export default async function VehiclesPage() {
  const access = await requireAccess("vehicles.view");
  const supabase = await createClient();
  const [{ data: brands }, { data: buildCounts }] = await Promise.all([
    supabase.from("vehicle_brands")
      .select("id, name, archived, vehicle_models(id, name, vehicle_type, image_url, archived, vehicle_generations(id, name, year_from, year_to, archived, vehicle_variants(id, name, body_type, archived)))")
      .order("sort_order").order("name"),
    supabase.from("builds").select("model_id"),
  ]);
  const counts: Record<string, number> = {};
  (buildCounts ?? []).forEach((b) => { if (b.model_id) counts[b.model_id] = (counts[b.model_id] ?? 0) + 1; });
  return (
    <>
      <PageHeader title="Fordonsdatabas" description="Märke → modell → generation → variant. Klicka på en modell för kunskapsbank, historik och monteringstider." />
      <VehicleBrowser brands={(brands ?? []) as unknown as BrandNode[]} buildCounts={counts} canManage={can(access, "vehicles.manage")} />
    </>
  );
}
