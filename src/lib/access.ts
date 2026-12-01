import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Permission =
  | "settings.manage" | "users.manage" | "activity.view"
  | "vehicles.view" | "vehicles.manage" | "vehicles.knowledge"
  | "articles.view" | "articles.manage" | "categories.manage" | "costs.view"
  | "suppliers.view" | "suppliers.manage" | "customers.view" | "customers.manage"
  | "quotes.view" | "quotes.manage"
  | "standard_quotes.view" | "standard_quotes.edit" | "standard_quotes.publish"
  | "builds.view_all" | "builds.manage" | "builds.assigned" | "builds.history"
  | "testdata.manage";

export interface Access {
  user_id: string;
  email: string | null;
  full_name: string;
  active: boolean;
  role: "admin" | "seller" | "mechanic" | null;
  role_name: string | null;
  can_view_costs: boolean;
  permissions: Permission[];
}

export const getAccess = cache(async (): Promise<Access | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_access");
  if (error || !data) return null;
  return data as unknown as Access;
});

export function can(access: Access | null, perm: Permission) {
  return !!access?.permissions.includes(perm);
}

/** Säkerställer inloggad + aktiv användare. Används i layout och sidor. */
export async function requireAccess(perm?: Permission): Promise<Access> {
  const access = await getAccess();
  if (!access) redirect("/login");
  if (!access.active || !access.role) redirect("/login?inaktiv=1");
  if (perm && !can(access, perm)) redirect("/?saknar=" + encodeURIComponent(perm));
  return access;
}
