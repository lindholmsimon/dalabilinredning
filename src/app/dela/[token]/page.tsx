import type { Metadata } from "next";
import { FileDown, Link2Off, Phone, Mail } from "lucide-react";
import { createAnonClient } from "@/lib/supabase/server";
import { QuoteDocumentView } from "@/components/document/quote-document-view";
import { PrintButton } from "./print-button";
import type { QuoteDocument } from "@/lib/document";

export const metadata: Metadata = { title: "Offert", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SharedQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data } = await createAnonClient().rpc("get_shared_document", { p_token: token });
  if (!data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-100 p-6 text-slate-900">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <Link2Off className="mx-auto mb-3 size-8 text-slate-400" />
          <h1 className="text-lg font-semibold">Länken är inte längre giltig</h1>
          <p className="mt-2 text-sm text-slate-600">Offerten kan ha gått ut eller länken har återkallats. Kontakta din kontaktperson för en ny länk.</p>
        </div>
      </main>
    );
  }
  const doc = data as unknown as QuoteDocument;
  const c = doc.company ?? {};
  return (
    <main className="min-h-dvh bg-slate-100 px-3 py-6 text-slate-900 sm:px-6 sm:py-10">
      <div className="no-print mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">{doc.kind === "quote" ? "Offert" : "Paketerbjudande"} från <strong>{c.name}</strong></div>
        <div className="flex gap-2">
          <PrintButton />
          <a href={`/api/dela/${token}/pdf`} className="inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium text-white shadow-sm" style={{ background: c.primary_color || "#0f766e" }}><FileDown className="size-4" /> Ladda ner PDF</a>
        </div>
      </div>
      <QuoteDocumentView doc={doc} footerSlot={(c.phone || c.email) && (
        <div className="no-print rounded-xl bg-slate-50 p-4 text-sm">
          <div className="font-medium">Frågor eller vill du gå vidare?</div>
          <div className="mt-1 flex flex-wrap gap-4 text-slate-600">
            {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:underline"><Phone className="size-4" /> {c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}?subject=${encodeURIComponent(`Angående ${doc.number}`)}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="size-4" /> {c.email}</a>}
          </div>
        </div>
      )} />
    </main>
  );
}
