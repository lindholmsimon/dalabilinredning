import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function loadArticleFormData() {
  const supabase = await createClient();
  const [{ data: categories }, { data: suppliers }] = await Promise.all([
    supabase.from("article_categories").select("id, name, parent_id").eq("archived", false).order("sort_order").order("name"),
    supabase.from("suppliers").select("id, name").eq("archived", false).order("name"),
  ]);
  return { categories: categories ?? [], suppliers: suppliers ?? [] };
}
