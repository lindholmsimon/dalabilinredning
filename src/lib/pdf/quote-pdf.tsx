import "server-only";
/* eslint-disable jsx-a11y/alt-text -- @react-pdf/renderer Image saknar alt-attribut */
import React from "react";
import { Document, Page, Text, View, Image, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { formatSEK, formatNumber, formatDateLong } from "@/lib/format";
import { vehicleLabel, type QuoteDocument } from "@/lib/document";

// Standardtypsnittet Helvetica (WinAnsi) täcker svenska tecken. Tecken utanför ersätts.
const clean = (s: string | null | undefined) => (s ?? "").replace(/[−→]/g, (c) => (c === "−" ? "-" : "->")).replace(/ | /g, " ");
const money = (o: number | null | undefined) => clean(formatSEK(o));
const isRaster = (u?: string | null) => !!u && /^https?:\/\//.test(u) && /\.(png|jpe?g)(\?|$)/i.test(u);

export async function renderQuotePdf(doc: QuoteDocument): Promise<Buffer> {
  const color = doc.company?.primary_color || "#0f766e";
  const s = StyleSheet.create({
    page: { padding: 36, paddingBottom: 56, fontSize: 9.5, fontFamily: "Helvetica", color: "#0f172a", lineHeight: 1.35 },
    bar: { position: "absolute", top: 0, left: 0, right: 0, height: 6, backgroundColor: color },
    row: { flexDirection: "row" },
    muted: { color: "#64748b" },
    h1: { fontSize: 18, fontFamily: "Helvetica-Bold" },
    label: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#64748b", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 3 },
    box: { backgroundColor: "#f8fafc", borderRadius: 4, padding: 10, flex: 1 },
    th: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#64748b", textTransform: "uppercase", paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: "#cbd5e1" },
    td: { paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
    footer: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: "#94a3b8" },
  });
  const c = doc.company ?? {};
  const itemized = doc.price_display === "itemized";
  const v = doc.vehicle ?? {};
  const heading = doc.kind === "standard_quote" ? "PAKETERBJUDANDE" : "OFFERT";
  const showImg = c.show_product_images !== false;

  const el = (
    <Document title={`${heading} ${doc.number}`} author={c.name} language="sv">
      <Page size="A4" style={s.page} wrap>
        <View style={s.bar} fixed />
        <View style={[s.row, { justifyContent: "space-between", marginBottom: 16 }]}>
          <View style={{ maxWidth: "55%" }}>
            {isRaster(c.logo_url) ? <Image src={c.logo_url!} style={{ height: 36, objectFit: "contain", marginBottom: 6, alignSelf: "flex-start" }} /> : <Text style={{ fontSize: 15, fontFamily: "Helvetica-Bold", color, marginBottom: 6 }}>{clean(c.name)}</Text>}
            <Text style={s.muted}>{clean([c.address, [c.postal_code, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", "))}</Text>
            <Text style={s.muted}>{clean([c.phone && `Tel ${c.phone}`, c.email].filter(Boolean).join(" · "))}</Text>
            {c.org_number && <Text style={s.muted}>Org.nr {clean(c.org_number)}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", color, letterSpacing: 1.5 }}>{heading}</Text>
            <Text style={s.h1}>{clean(doc.number)}</Text>
            {doc.version_no > 1 && <Text style={s.muted}>Version {doc.version_no}</Text>}
            <Text style={{ marginTop: 6 }}>Datum: {clean(formatDateLong(doc.date))}</Text>
            {doc.valid_until && <Text>Giltig till: {clean(formatDateLong(doc.valid_until))}</Text>}
          </View>
        </View>

        <View style={[s.row, { gap: 10, marginBottom: 14 }]}>
          <View style={s.box}>
            <Text style={s.label}>Kund</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(doc.customer?.name) || "-"}</Text>
            {doc.customer?.org_number && <Text>Org.nr {clean(doc.customer.org_number)}</Text>}
            {doc.customer?.address && <Text>{clean(doc.customer.address)}</Text>}
            {(doc.customer?.postal_code || doc.customer?.city) && <Text>{clean(`${doc.customer.postal_code ?? ""} ${doc.customer.city ?? ""}`)}</Text>}
            {doc.customer?.contact?.name && <Text>Att: {clean(doc.customer.contact.name)}</Text>}
          </View>
          <View style={[s.box, s.row, { gap: 8 }]}>
            {c.show_vehicle_image !== false && isRaster(v.image_url) && <Image src={v.image_url!} style={{ width: 70, height: 45, objectFit: "cover", borderRadius: 3 }} />}
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Fordon</Text>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(vehicleLabel(v)) || "-"}</Text>
              {(v.model_year || v.years) && <Text>{v.model_year ? `Årsmodell ${v.model_year}` : `Årsmodeller ${clean(v.years)}`}</Text>}
              {v.registration_number && <Text>Reg.nr {clean(v.registration_number)}</Text>}
              {v.vin && <Text>VIN {clean(v.vin)}</Text>}
            </View>
          </View>
        </View>

        {doc.title && <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 4 }}>{clean(doc.title)}</Text>}
        {(doc.message || c.intro) && <Text style={[s.muted, { marginBottom: 10 }]}>{clean(doc.message || c.intro)}</Text>}

        <View style={s.row} fixed>
          <Text style={[s.th, { flex: 1 }]}>Beskrivning</Text>
          <Text style={[s.th, { width: 60, textAlign: "right" }]}>Antal</Text>
          {itemized && <Text style={[s.th, { width: 75, textAlign: "right" }]}>À-pris</Text>}
          {itemized && <Text style={[s.th, { width: 80, textAlign: "right" }]}>Summa</Text>}
        </View>
        {doc.items.map((it, i) => it.type === "text" ? (
          <View key={i} style={[s.td]} wrap={false}><Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(it.name)}</Text></View>
        ) : (
          <View key={i} style={[s.row, s.td]} wrap={false}>
            <View style={[s.row, { flex: 1, gap: 6 }]}>
              {showImg && isRaster(it.image_url) && <Image src={it.image_url!} style={{ width: 26, height: 26, objectFit: "cover", borderRadius: 2 }} />}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(it.name)}</Text>
                {it.description && <Text style={[s.muted, { fontSize: 8 }]}>{clean(it.description)}</Text>}
                {it.article_number && <Text style={{ fontSize: 7, color: "#94a3b8" }}>{clean(it.article_number)}</Text>}
              </View>
            </View>
            <Text style={{ width: 60, textAlign: "right" }}>{clean(`${formatNumber(it.quantity)} ${it.unit ?? ""}`)}</Text>
            {itemized && <Text style={{ width: 75, textAlign: "right" }}>{money(it.unit_price_ore)}{it.discount_percent ? `\n-${formatNumber(it.discount_percent)} %` : ""}</Text>}
            {itemized && <Text style={{ width: 80, textAlign: "right", fontFamily: "Helvetica-Bold" }}>{money(it.line_total_ore)}</Text>}
          </View>
        ))}

        <View style={{ alignSelf: "flex-end", width: 220, marginTop: 12 }} wrap={false}>
          {itemized && doc.totals.material_ore !== undefined && <TotRow l="Material" v={money(doc.totals.material_ore)} />}
          {itemized && !!doc.totals.labor_ore && <TotRow l="Montering" v={money(doc.totals.labor_ore)} />}
          {!!doc.totals.discount_ore && <TotRow l="Rabatt" v={`-${money(doc.totals.discount_ore)}`} />}
          <TotRow l={doc.price_display === "package" ? "Paketpris exkl. moms" : "Summa exkl. moms"} v={money(doc.totals.net_ore)} />
          <TotRow l="Moms" v={money(doc.totals.vat_ore)} />
          <View style={[s.row, { justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#cbd5e1", paddingTop: 5, marginTop: 3 }]}>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, color }}>Att betala inkl. moms</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, color }}>{money(doc.totals.total_ore)}</Text>
          </View>
        </View>

        {(doc.terms?.payment || doc.terms?.delivery || doc.terms?.other) && (
          <View style={[s.row, { gap: 12, marginTop: 20, paddingTop: 10, borderTopWidth: 0.5, borderTopColor: "#e2e8f0" }]} wrap={false}>
            {doc.terms.payment && <Terms t="Betalningsvillkor" x={doc.terms.payment} />}
            {doc.terms.delivery && <Terms t="Leveransvillkor" x={doc.terms.delivery} />}
            {doc.terms.other && <Terms t="Övriga villkor" x={doc.terms.other} />}
          </View>
        )}

        <View style={s.footer} fixed>
          <Text>{clean(c.footer ?? c.name)}</Text>
          <Text>{clean([c.website, c.bankgiro && `Bankgiro ${c.bankgiro}`, c.vat_number && `Momsreg.nr ${c.vat_number}`].filter(Boolean).join(" · "))}</Text>
          <Text render={({ pageNumber, totalPages }) => `Sida ${pageNumber} av ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
  return renderToBuffer(el);
}

function TotRow({ l, v }: { l: string; v: string }) {
  return <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 }}><Text style={{ color: "#475569" }}>{l}</Text><Text>{v}</Text></View>;
}
function Terms({ t, x }: { t: string; x: string }) {
  return <View style={{ flex: 1 }}><Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 2 }}>{t}</Text><Text style={{ color: "#475569", fontSize: 8.5 }}>{clean(x)}</Text></View>;
}

export function pdfResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename.replace(/[^\w.\-åäöÅÄÖ ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
