"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { FileSpreadsheet, Upload, CheckCircle2, AlertTriangle, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { useAction } from "@/components/app/use-action";
import { ARTICLE_COLUMNS, mapHeader, parseBool, type ArticleColumnKey } from "@/lib/article-io";
import { formatSEK, parseSEKToOre, parseDecimal } from "@/lib/format";
import { importArticles, type ImportRow } from "../actions";

interface Parsed { row: ImportRow; errors: string[]; isUpdate: boolean }

export function ImportClient({ existing, canViewCosts }: { existing: string[]; canViewCosts: boolean }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [mapping, setMapping] = useState<(ArticleColumnKey | null)[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [parsed, setParsed] = useState<Parsed[]>([]);
  const [result, setResult] = useState<{ created: number; updated: number; errors: string[] } | null>(null);
  const { pending, run } = useAction();
  const router = useRouter();
  const exSet = new Set(existing);

  async function readFile(file: File) {
    setResult(null); setFileName(file.name);
    let table: string[][] = [];
    if (file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv") {
      const text = await file.text();
      const res = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: true, delimiter: "" });
      table = res.data;
    } else {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      ws.eachRow({ includeEmpty: false }, (row) => {
        const vals = (row.values as unknown[]).slice(1).map((v) => {
          if (v && typeof v === "object" && "text" in (v as object)) return String((v as { text: string }).text);
          if (v && typeof v === "object" && "result" in (v as object)) return String((v as { result: unknown }).result ?? "");
          return v === null || v === undefined ? "" : String(v);
        });
        table.push(vals);
      });
    }
    if (table.length < 2) { setParsed([]); setHeaders([]); return; }
    const hdr = table[0].map((h) => String(h).trim());
    const map = hdr.map(mapHeader);
    setHeaders(hdr); setMapping(map);
    build(table.slice(1), map);
  }

  function build(body: string[][], map: (ArticleColumnKey | null)[]) {
    const out: Parsed[] = body.filter((r) => r.some((c) => String(c).trim() !== "")).map((cells) => {
      const get = (k: ArticleColumnKey) => { const i = map.indexOf(k); return i >= 0 ? String(cells[i] ?? "").trim() : ""; };
      const errors: string[] = [];
      const sale = parseSEKToOre(get("sale_price"));
      const cost = get("purchase_price") ? parseSEKToOre(get("purchase_price")) : null;
      if (!get("article_number")) errors.push("Artikelnummer saknas");
      if (!get("name")) errors.push("Namn saknas");
      if (sale === null) errors.push("Ogiltigt försäljningspris");
      if (get("purchase_price") && cost === null) errors.push("Ogiltigt inköpspris");
      const vat = get("vat_rate") ? parseDecimal(get("vat_rate").replace("%", "")) : 25;
      const row: ImportRow = {
        article_number: get("article_number"), name: get("name"), supplier_article_number: get("supplier_article_number") || null,
        category: get("category") || null, subcategory: get("subcategory") || null, supplier: get("supplier") || null,
        purchase_price_ore: cost, sale_price_ore: sale ?? 0, vat_rate: vat ?? 25, unit: get("unit") || "st",
        est_install_minutes: Math.round(parseDecimal(get("est_install_minutes")) ?? 0), description: get("description") || null,
        product_url: get("product_url") || null, is_universal: parseBool(get("is_universal")) ?? false,
      };
      return { row, errors, isUpdate: exSet.has(row.article_number.toLowerCase()) };
    });
    setParsed(out);
  }

  const valid = parsed.filter((p) => p.errors.length === 0);
  const template = "﻿" + ARTICLE_COLUMNS.filter((c) => c.key !== "archived").map((c) => c.header).join(";") + "\r\nDBI-EX-0001;Exempelartikel;LEV-123;Extraljus;Fjärrljus;;1000,00;1890,00;25;st;45;Beskrivning;https://;Ja\r\n";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>1. Välj fil</CardTitle><CardDescription>Första raden ska innehålla kolumnrubriker. Rubriker som i exporten känns igen automatiskt.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Upload className="size-4" /> Välj Excel- eller CSV-fil
            <input type="file" accept=".xlsx,.csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
          </label>
          <a className="inline-flex items-center gap-1 text-sm text-primary hover:underline" href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`} download="artikelmall.csv"><Download className="size-4" /> Ladda ner mall</a>
          {fileName && <span className="flex items-center gap-2 text-sm text-muted-foreground"><FileSpreadsheet className="size-4" /> {fileName}</span>}
        </CardContent>
      </Card>

      {headers.length > 0 && (
        <Card>
          <CardHeader><CardTitle>2. Kolumner</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {headers.map((h, i) => (
              <Badge key={i} variant={mapping[i] ? "green" : "gray"}>{h} → {mapping[i] ? ARTICLE_COLUMNS.find((c) => c.key === mapping[i])!.header : "ignoreras"}</Badge>
            ))}
            {!canViewCosts && mapping.includes("purchase_price") && <p className="w-full text-xs text-muted-foreground">Inköpspriser importeras för nya artiklar. Befintliga inköpspriser kan endast ändras av användare med kostnadsbehörighet.</p>}
          </CardContent>
        </Card>
      )}

      {parsed.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>3. Förhandsgranska</CardTitle>
              <CardDescription>{parsed.length} rader · {valid.filter((p) => !p.isUpdate).length} nya · {valid.filter((p) => p.isUpdate).length} uppdateras · {parsed.length - valid.length} med fel (hoppas över)</CardDescription>
            </div>
            <Button disabled={pending || valid.length === 0} onClick={() => run(() => importArticles(valid.map((p) => p.row)), { onSuccess: (r) => { setResult(r!); router.refresh(); } })}>
              <CheckCircle2 /> Importera {valid.length} artiklar
            </Button>
          </CardHeader>
          <CardContent className="max-h-[60vh] overflow-auto p-0">
            <Table>
              <THead><TR><TH>Status</TH><TH>Artikelnr</TH><TH>Namn</TH><TH>Kategori</TH><TH>Leverantör</TH>{canViewCosts && <TH className="text-right">Inköp</TH>}<TH className="text-right">Försäljning</TH><TH>Enhet</TH></TR></THead>
              <TBody>
                {parsed.map((p, i) => (
                  <TR key={i} className={p.errors.length ? "bg-red-500/5" : ""}>
                    <TD>{p.errors.length ? <span className="flex items-center gap-1 text-xs text-red-600"><AlertTriangle className="size-3.5" />{p.errors.join(", ")}</span> : p.isUpdate ? <Badge variant="blue">Uppdateras</Badge> : <Badge variant="green">Ny</Badge>}</TD>
                    <TD className="font-mono text-xs">{p.row.article_number}</TD>
                    <TD>{p.row.name}</TD>
                    <TD className="text-muted-foreground">{[p.row.category, p.row.subcategory].filter(Boolean).join(" / ") || "–"}</TD>
                    <TD className="text-muted-foreground">{p.row.supplier ?? "–"}</TD>
                    {canViewCosts && <TD className="text-right tabular">{formatSEK(p.row.purchase_price_ore)}</TD>}
                    <TD className="text-right tabular">{formatSEK(p.row.sale_price_ore)}</TD>
                    <TD>{p.row.unit}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card className="border-emerald-500/40">
          <CardContent className="pt-5 text-sm">
            <p className="font-medium">Import klar: {result.created} nya och {result.updated} uppdaterade artiklar.</p>
            {result.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-red-600">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            <Button className="mt-3" variant="outline" onClick={() => router.push("/artiklar")}>Till artikelregistret</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
