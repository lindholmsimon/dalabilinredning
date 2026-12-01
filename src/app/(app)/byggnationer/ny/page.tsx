import { requireAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderData } from "@/lib/builder-data";
import { PageHeader } from "@/components/app/page-header";
import { NewBuildClient } from "./client";

export const metadata = { title: "Ny byggnation" };

export default async function NewBuildPage({ searchParams }: { searchParams: Promise<{ fran?: string; id?: string }> }) {
  await requireAccess("builds.manage");
  const sp = await searchParams;
  const supabase = await createClient();
  const [data, { data: builds }, { data: quotes }, { data: sqvs }, { data: mechanics }] = await Promise.all([
    loadBuilderData(),
    supabase.from("builds").select("id, build_number, title, status, vehicle_snapshot, completed_at").in("status", ["completed", "archived", "in_progress"]).order("created_at", { ascending: false }).limit(200),
    supabase.from("quotes").select("id, quote_number, title, customers(name), quote_versions!quotes_current_version_fk(net_ore)").eq("status", "accepted").order("accepted_at", { ascending: false }).limit(100),
    supabase.from("standard_quote_versions").select("id, version_no, title, fixed_price_ore").eq("status", "published").order("title"),
    supabase.from("profiles").select("id, full_name, role_id").eq("active", true).order("full_name"),
  ]);
  return (
    <>
      <PageHeader back={{ href: "/byggnationer", label: "Byggnationer" }} title="Ny byggnation" description="Skapa manuellt, från en tidigare byggnation, från en accepterad offert eller från en standardoffert." />
      <NewBuildClient {...data} initialMode={(sp.fran as "manual") ?? "manual"} initialSource={sp.id ?? null}
        builds={(builds ?? []).map((b) => ({ id: b.id, label: `${b.build_number} · ${b.title ?? ""} · ${[(b.vehicle_snapshot as { brand?: string }).brand, (b.vehicle_snapshot as { model?: string }).model].filter(Boolean).join(" ")}` }))}
        quotes={((quotes ?? []) as unknown as { id: string; quote_number: string; title: string | null; customers: { name: string } | null }[]).map((q) => ({ id: q.id, label: `${q.quote_number} · ${q.customers?.name ?? ""} · ${q.title ?? ""}` }))}
        sqvs={(sqvs ?? []).map((v) => ({ id: v.id, label: `${v.title} (v${v.version_no})` }))}
        mechanics={(mechanics ?? []).map((m) => ({ id: m.id, name: m.full_name }))} />
    </>
  );
}
