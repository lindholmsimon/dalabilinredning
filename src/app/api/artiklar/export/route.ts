import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { getAccess, can } from "@/lib/access";
import { ARTICLE_COLUMNS } from "@/lib/article-io";

export async function GET(req: NextRequest) {
  const access = await getAccess();
  if (!access || !can(access, "articles.view")) return new NextResponse("Behörighet saknas", { status: 403 });
  const sp = req.nextUrl.searchParams;
  const supabase = await createClient();
  let q = supabase.from("articles").select("article_number, supplier_article_number, name, sale_price_ore, vat_rate, unit, est_install_minutes, description, product_url, is_universal, archived, cat:article_categories!articles_category_id_fkey(name), sub:article_categories!articles_subcategory_id_fkey(name), suppliers(name), article_costs(purchase_price_ore)").order("article_number").limit(10000);
  const term = sp.get("q")?.trim().replace(/[%_,()]/g, "");
  if (term) q = q.or(`name.ilike.%${term}%,article_number.ilike.%${term}%,supplier_article_number.ilike.%${term}%`);
  if (sp.get("kategori")) q = q.or(`category_id.eq.${sp.get("kategori")},subcategory_id.eq.${sp.get("kategori")}`);
  if (sp.get("leverantor")) q = q.eq("supplier_id", sp.get("leverantor")!);
  const st = sp.get("status");
  q = st === "arkiverade" ? q.eq("archived", true) : st === "alla" ? q : q.eq("archived", false);
  const { data, error } = await q;
  if (error) return new NextResponse(error.message, { status: 500 });

  const showCost = access.can_view_costs;
  const cols = ARTICLE_COLUMNS.filter((c) => showCost || c.key !== "purchase_price");
  type R = { article_number: string; supplier_article_number: string | null; name: string; sale_price_ore: number; vat_rate: number; unit: string; est_install_minutes: number; description: string | null; product_url: string | null; is_universal: boolean; archived: boolean; cat: { name: string } | null; sub: { name: string } | null; suppliers: { name: string } | null; article_costs: { purchase_price_ore: number } | null };
  const rows = (data as unknown as R[]).map((a) => ({
    article_number: a.article_number, name: a.name, supplier_article_number: a.supplier_article_number ?? "",
    category: a.cat?.name ?? "", subcategory: a.sub?.name ?? "", supplier: a.suppliers?.name ?? "",
    purchase_price: a.article_costs ? a.article_costs.purchase_price_ore / 100 : "",
    sale_price: a.sale_price_ore / 100, vat_rate: Number(a.vat_rate), unit: a.unit, est_install_minutes: a.est_install_minutes,
    description: a.description ?? "", product_url: a.product_url ?? "", is_universal: a.is_universal ? "Ja" : "Nej", archived: a.archived ? "Ja" : "Nej",
  }));
  const stamp = new Date().toISOString().slice(0, 10);

  if (sp.get("format") === "csv") {
    const esc = (v: unknown) => { const s = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = "﻿" + [cols.map((c) => c.header).join(";"), ...rows.map((r) => cols.map((c) => esc(r[c.key as keyof typeof r])).join(";"))].join("\r\n");
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="artiklar-${stamp}.csv"` } });
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Artiklar");
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.key === "name" || c.key === "description" ? 40 : 18 }));
  ws.addRows(rows);
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ["purchase_price", "sale_price"].forEach((k) => { const col = ws.getColumn(k); if (col) col.numFmt = "#,##0.00"; });
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="artiklar-${stamp}.xlsx"` } });
}
