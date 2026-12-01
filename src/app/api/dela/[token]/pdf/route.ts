import { createAnonClient } from "@/lib/supabase/server";
import { renderQuotePdf, pdfResponse } from "@/lib/pdf/quote-pdf";
import type { QuoteDocument } from "@/lib/document";

export const runtime = "nodejs";

// Publik: endast giltig, ej återkallad token ger dokumentet. Innehåller aldrig interna uppgifter.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data } = await createAnonClient().rpc("get_shared_document", { p_token: token });
  if (!data) return new Response("Länken är ogiltig, har gått ut eller har återkallats.", { status: 404 });
  const doc = data as unknown as QuoteDocument;
  return pdfResponse(await renderQuotePdf(doc), `${doc.kind === "quote" ? "Offert " + doc.number : doc.title ?? doc.number}.pdf`);
}
