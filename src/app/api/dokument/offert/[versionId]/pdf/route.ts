import { createClient } from "@/lib/supabase/server";
import { renderQuotePdf, pdfResponse } from "@/lib/pdf/quote-pdf";
import type { QuoteDocument } from "@/lib/document";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_quote_document", { p_version_id: versionId });
  if (error || !data) return new Response("Offerten hittades inte eller du saknar behörighet", { status: error?.code === "42501" ? 403 : 404 });
  const doc = data as unknown as QuoteDocument;
  return pdfResponse(await renderQuotePdf(doc), `Offert ${doc.number}${doc.version_no > 1 ? ` v${doc.version_no}` : ""}.pdf`);
}
