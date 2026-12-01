import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { SETTINGS_COLUMNS } from "@/lib/builder-data";
import { SettingsTabs } from "./client";

export const metadata = { title: "Inställningar" };

export default async function SettingsPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const [{ data: settings }, { data: laborCost }, { data: profile }, usersRes, { data: roles }, { data: categories }, activityRes, testRes] = await Promise.all([
    supabase.from("company_settings").select(SETTINGS_COLUMNS).eq("id", 1).single(),
    supabase.rpc("get_labor_cost"),
    supabase.from("profiles").select("full_name, phone, email").eq("id", access.user_id).single(),
    can(access, "users.manage") ? supabase.from("profiles").select("id, email, full_name, role_id, active, can_view_costs, created_at").order("created_at") : Promise.resolve({ data: [] }),
    supabase.from("roles").select("id, key, name, description").order("id"),
    supabase.from("article_categories").select("id, name, parent_id, sort_order, archived").order("sort_order").order("name"),
    supabase.from("activity_logs").select("id, action, summary, created_at, entity_type, entity_id, details, profiles(full_name)").order("created_at", { ascending: false }).limit(can(access, "activity.view") ? 300 : 50),
    can(access, "testdata.manage") ? Promise.all([
      supabase.from("articles").select("id", { count: "exact", head: true }).eq("is_test_data", true),
      supabase.from("quotes").select("id", { count: "exact", head: true }).eq("is_test_data", true),
      supabase.from("builds").select("id", { count: "exact", head: true }).eq("is_test_data", true),
      supabase.from("customers").select("id", { count: "exact", head: true }).eq("is_test_data", true),
    ]) : Promise.resolve(null),
  ]);
  return (
    <>
      <PageHeader title="Inställningar" description="Företag, offertutseende, användare, kategorier och logg." />
      <SettingsTabs
        perms={access.permissions} userId={access.user_id} canViewCosts={access.can_view_costs}
        settings={{ ...(settings as unknown as Record<string, unknown>), labor_cost_ore: laborCost ?? null } as never}
        profile={profile ?? { full_name: "", phone: null, email: null }}
        users={(usersRes.data ?? []) as never} roles={roles ?? []} categories={categories ?? []}
        activity={(activityRes.data ?? []) as never}
        testCounts={testRes ? { articles: testRes[0].count ?? 0, quotes: testRes[1].count ?? 0, builds: testRes[2].count ?? 0, customers: testRes[3].count ?? 0 } : null}
      />
    </>
  );
}
