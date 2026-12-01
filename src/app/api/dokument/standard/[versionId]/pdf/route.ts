import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { renderQuotePdf, pdfResponse } from "@/lib/pdf/quote-pdf";
import type { QuoteDocument } from "@/lib/document";

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await params;
  const customer = req.nextUrl.searchParams.get("kund");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_standard_quote_document", { p_version_id: versionId, p_customer_id: customer ?? undefined });
  if (error || !data) return new Response("Hittades inte eller behörighet saknas", { status: error?.code === "42501" ? 403 : 404 });
  const doc = data as unknown as QuoteDocument;
  return pdfResponse(await renderQuotePdf(doc), `${doc.title ?? doc.number}.pdf`);
}
