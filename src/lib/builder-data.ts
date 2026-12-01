import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BrandOpt, CategoryOpt, CustomerOpt, Settings } from "@/components/quote-builder/types";

export const SETTINGS_COLUMNS = "id, company_name, org_number, vat_number, address, postal_code, city, phone, email, website, bankgiro, logo_url, primary_color, accent_color, quote_intro, payment_terms, delivery_terms, other_terms, quote_footer, quote_validity_days, default_vat_rate, labor_rate_ore, show_product_images, show_vehicle_image";

export async function loadBuilderData() {
  const supabase = await createClient();
  const [{ data: customers }, { data: brands }, { data: categories }, { data: settings }] = await Promise.all([
    supabase.from("customers").select("id, name, customer_type, default_discount_percent, org_number, email, phone, address, postal_code, city, customer_contacts(id, name, title, email, is_primary)").eq("archived", false).order("name"),
    supabase.from("vehicle_brands").select("id, name, vehicle_models(id, name, vehicle_type, image_url, archived, vehicle_generations(id, name, year_from, year_to, image_url, archived, vehicle_variants(id, name, body_type, archived)))").eq("archived", false).order("sort_order").order("name"),
    supabase.from("article_categories").select("id, name, parent_id").eq("archived", false).order("sort_order"),
    supabase.from("company_settings").select(SETTINGS_COLUMNS).eq("id", 1).single(),
  ]);
  const { data: laborCost } = await supabase.rpc("get_labor_cost");
  type RawVariant = { id: string; name: string; body_type: string | null; archived: boolean };
  type RawGen = { id: string; name: string; year_from: number | null; year_to: number | null; image_url: string | null; archived: boolean; vehicle_variants: RawVariant[] };
  type RawModel = { id: string; name: string; vehicle_type: string | null; image_url: string | null; archived: boolean; vehicle_generations: RawGen[] };
  type RawBrand = { id: string; name: string; vehicle_models: RawModel[] };
  const tree: BrandOpt[] = ((brands ?? []) as unknown as RawBrand[]).map((b) => ({
    id: b.id, name: b.name,
    vehicle_models: b.vehicle_models.filter((m) => !m.archived).sort((x, y) => x.name.localeCompare(y.name, "sv")).map((m) => ({
      id: m.id, name: m.name, vehicle_type: m.vehicle_type, image_url: m.image_url,
      vehicle_generations: m.vehicle_generations.filter((g) => !g.archived).sort((x, y) => (y.year_from ?? 0) - (x.year_from ?? 0)).map((g) => ({
        id: g.id, name: g.name, year_from: g.year_from, year_to: g.year_to, image_url: g.image_url,
        vehicle_variants: g.vehicle_variants.filter((v) => !v.archived).map((v) => ({ id: v.id, name: v.name, body_type: v.body_type })),
      })),
    })),
  })).filter((b) => b.vehicle_models.length > 0);
  return {
    customers: ((customers ?? []) as unknown as CustomerOpt[]).map((c) => ({ ...c, default_discount_percent: Number(c.default_discount_percent) })),
    brands: tree,
    categories: (categories ?? []) as CategoryOpt[],
    settings: { ...(settings as unknown as Settings), labor_cost_ore: Number(laborCost ?? 0), default_vat_rate: Number((settings as unknown as Settings).default_vat_rate) },
  };
}
