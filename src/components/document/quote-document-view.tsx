/* eslint-disable @next/next/no-img-element */
import { formatSEK, formatNumber, formatDateLong } from "@/lib/format";
import { vehicleLabel, type QuoteDocument } from "@/lib/document";
import { VehicleImage } from "@/components/app/vehicle-image";

/** Responsiv webbvy av ett kunddokument. Samma data som PDF:en. */
export function QuoteDocumentView({ doc, footerSlot }: { doc: QuoteDocument; footerSlot?: React.ReactNode }) {
  const c = doc.company ?? {};
  const color = c.primary_color || "#0f766e";
  const itemized = doc.price_display === "itemized";
  const v = doc.vehicle ?? {};
  const showImg = c.show_product_images !== false;
  const heading = doc.kind === "standard_quote" ? "Paketerbjudande" : "Offert";

  return (
    <article className="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-sm print:border-0 print:shadow-none">
      <header className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-10" style={{ borderTop: `6px solid ${color}` }}>
        <div className="min-w-0">
          {c.logo_url ? <img src={c.logo_url} alt={c.name ?? ""} className="mb-3 h-12 w-auto object-contain" /> : (
            <div className="mb-3 flex items-center gap-2">
              <div className="flex size-10 items-center justify-center rounded-lg text-lg font-bold text-white" style={{ background: color }}>{(c.name ?? "D")[0]}</div>
              <span className="text-lg font-semibold">{c.name}</span>
            </div>
          )}
          <div className="text-sm leading-relaxed text-slate-600">
            {c.address && <div>{c.address}</div>}
            {(c.postal_code || c.city) && <div>{c.postal_code} {c.city}</div>}
            {c.phone && <div>Tel {c.phone}</div>}
            {c.email && <div>{c.email}</div>}
            {c.org_number && <div>Org.nr {c.org_number}</div>}
          </div>
        </div>
        <div className="sm:text-right">
          <div className="text-xs font-semibold uppercase tracking-widest" style={{ color }}>{heading}</div>
          <div className="mt-1 text-2xl font-semibold">{doc.number}</div>
          {doc.version_no > 1 && <div className="text-sm text-slate-500">Version {doc.version_no}</div>}
          <dl className="mt-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm sm:justify-end">
            <dt className="text-slate-500">Datum</dt><dd>{formatDateLong(doc.date)}</dd>
            {doc.valid_until && <><dt className="text-slate-500">Giltig till</dt><dd>{formatDateLong(doc.valid_until)}</dd></>}
          </dl>
        </div>
      </header>

      <section className="grid gap-6 border-y bg-slate-50 p-6 sm:grid-cols-2 sm:px-10">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kund</div>
          {doc.customer?.name ? (
            <div className="mt-1 text-sm leading-relaxed">
              <div className="font-medium">{doc.customer.name}</div>
              {doc.customer.org_number && <div>Org.nr {doc.customer.org_number}</div>}
              {doc.customer.address && <div>{doc.customer.address}</div>}
              {(doc.customer.postal_code || doc.customer.city) && <div>{doc.customer.postal_code} {doc.customer.city}</div>}
              {doc.customer.contact?.name && <div className="mt-1">Att: {doc.customer.contact.name}</div>}
              {(doc.customer.contact?.email || doc.customer.email) && <div>{doc.customer.contact?.email || doc.customer.email}</div>}
            </div>
          ) : <div className="mt-1 text-sm text-slate-500">–</div>}
        </div>
        <div className="flex gap-4">
          {c.show_vehicle_image !== false && (
            <div className="hidden h-20 w-32 shrink-0 overflow-hidden rounded-lg sm:block"><VehicleImage src={v.image_url} type={null} alt={vehicleLabel(v)} /></div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fordon</div>
            <div className="mt-1 text-sm leading-relaxed">
              <div className="font-medium">{vehicleLabel(v) || "–"}</div>
              {(v.model_year || v.years) && <div>{v.model_year ? `Årsmodell ${v.model_year}` : `Årsmodeller ${v.years}`}</div>}
              {v.registration_number && <div>Reg.nr {v.registration_number}</div>}
              {v.vin && <div className="break-all">VIN {v.vin}</div>}
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-6 p-6 sm:p-10">
        {(doc.title || doc.message || c.intro) && (
          <div className="space-y-2">
            {doc.title && <h2 className="text-xl font-semibold">{doc.title}</h2>}
            {(doc.message || c.intro) && <p className="whitespace-pre-line text-sm text-slate-600">{doc.message || c.intro}</p>}
          </div>
        )}
        {doc.images && doc.images.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{doc.images.map((src) => <img key={src} src={src} alt="" className="aspect-video w-full rounded-lg object-cover" />)}</div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2 font-medium">Beskrivning</th>
                <th className="py-2 px-2 text-right font-medium">Antal</th>
                {itemized && <th className="py-2 px-2 text-right font-medium">À-pris</th>}
                {itemized && <th className="py-2 pl-2 text-right font-medium">Summa</th>}
              </tr>
            </thead>
            <tbody>
              {doc.items.map((it, i) => it.type === "text" ? (
                <tr key={i} className="border-b border-slate-100"><td colSpan={itemized ? 4 : 2} className="py-3 font-medium text-slate-700">{it.name}</td></tr>
              ) : (
                <tr key={i} className="border-b border-slate-100 align-top">
                  <td className="py-3 pr-2">
                    <div className="flex gap-3">
                      {showImg && it.image_url && <img src={it.image_url} alt="" className="size-12 shrink-0 rounded-md border object-cover" />}
                      <div>
                        <div className="font-medium">{it.name}</div>
                        {it.description && <div className="mt-0.5 text-xs text-slate-500">{it.description}</div>}
                        {it.article_number && <div className="mt-0.5 font-mono text-[11px] text-slate-400">{it.article_number}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap py-3 px-2 text-right tabular">{formatNumber(it.quantity)} {it.unit}</td>
                  {itemized && <td className="whitespace-nowrap py-3 px-2 text-right tabular">{formatSEK(it.unit_price_ore)}{it.discount_percent ? <div className="text-xs text-emerald-700">−{formatNumber(it.discount_percent)} %</div> : null}</td>}
                  {itemized && <td className="whitespace-nowrap py-3 pl-2 text-right tabular font-medium">{formatSEK(it.line_total_ore)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            {itemized && doc.totals.material_ore !== undefined && <Row label="Material" value={formatSEK(doc.totals.material_ore)} />}
            {itemized && !!doc.totals.labor_ore && <Row label="Montering" value={formatSEK(doc.totals.labor_ore)} />}
            {!!doc.totals.discount_ore && <Row label="Rabatt" value={`−${formatSEK(doc.totals.discount_ore)}`} className="text-emerald-700" />}
            <Row label={doc.price_display === "package" ? "Paketpris exkl. moms" : "Summa exkl. moms"} value={formatSEK(doc.totals.net_ore)} />
            <Row label="Moms" value={formatSEK(doc.totals.vat_ore)} />
            <div className="flex justify-between border-t pt-2 text-base font-semibold" style={{ color }}><dt>Att betala inkl. moms</dt><dd className="tabular">{formatSEK(doc.totals.total_ore)}</dd></div>
          </dl>
        </div>

        {(doc.terms?.payment || doc.terms?.delivery || doc.terms?.other) && (
          <div className="grid gap-4 border-t pt-6 text-sm sm:grid-cols-3">
            {doc.terms.payment && <Terms title="Betalningsvillkor" text={doc.terms.payment} />}
            {doc.terms.delivery && <Terms title="Leveransvillkor" text={doc.terms.delivery} />}
            {doc.terms.other && <Terms title="Övriga villkor" text={doc.terms.other} />}
          </div>
        )}
        {footerSlot}
      </div>
      <footer className="flex flex-wrap justify-between gap-2 border-t bg-slate-50 px-6 py-4 text-xs text-slate-500 sm:px-10">
        <span>{c.footer ?? c.name}</span>
        <span>{[c.website, c.bankgiro && `Bankgiro ${c.bankgiro}`, c.vat_number && `Momsreg.nr ${c.vat_number}`].filter(Boolean).join(" · ")}</span>
      </footer>
    </article>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return <div className={`flex justify-between ${className ?? ""}`}><dt className="text-slate-600">{label}</dt><dd className="tabular">{value}</dd></div>;
}
function Terms({ title, text }: { title: string; text: string }) {
  return <div><div className="font-medium">{title}</div><p className="mt-1 whitespace-pre-line text-slate-600">{text}</p></div>;
}
