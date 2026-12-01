"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { Building2, Palette, UserCircle, Users, FolderTree, Activity, FlaskConical, Plug, Save, Plus, Pencil, Archive, ArchiveRestore, Trash2, Mail, Lock, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { UploadButton } from "@/components/app/image-upload";
import { useAction } from "@/components/app/use-action";
import { formatDateTime, formatSEK, oreToInput, parseSEKToOre, parseDecimal } from "@/lib/format";
import { saveSettings, saveProfile, changePassword, updateUserAccess, inviteUser, saveCategory, setCategoryArchived, deleteTestData, type SettingsInput } from "./actions";

type Settings = SettingsInput & { labor_cost_ore: number | null };
interface UserRow { id: string; email: string | null; full_name: string; role_id: number | null; active: boolean; can_view_costs: boolean | null; created_at: string }
interface Cat { id: string; name: string; parent_id: string | null; sort_order: number; archived: boolean }
interface Log { id: number; action: string; summary: string; created_at: string; entity_type: string; details: Record<string, unknown>; profiles: { full_name: string } | null }

export function SettingsTabs({ perms, userId, canViewCosts, settings, profile, users, roles, categories, activity, testCounts }: {
  perms: string[]; userId: string; canViewCosts: boolean; settings: Settings; profile: { full_name: string; phone: string | null; email: string | null };
  users: UserRow[]; roles: { id: number; key: string; name: string; description: string | null }[]; categories: Cat[]; activity: Log[];
  testCounts: { articles: number; quotes: number; builds: number; customers: number } | null;
}) {
  const has = (p: string) => perms.includes(p);
  const first = has("settings.manage") ? "company" : "profile";
  return (
    <Tabs defaultValue={first}>
      <TabsList className="mb-2 flex-wrap">
        {has("settings.manage") && <TabsTrigger value="company"><Building2 /> Företag</TabsTrigger>}
        {has("settings.manage") && <TabsTrigger value="quote"><Palette /> Offertutseende & villkor</TabsTrigger>}
        <TabsTrigger value="profile"><UserCircle /> Min profil</TabsTrigger>
        {has("users.manage") && <TabsTrigger value="users"><Users /> Användare & behörigheter</TabsTrigger>}
        {has("categories.manage") && <TabsTrigger value="categories"><FolderTree /> Artikelkategorier</TabsTrigger>}
        <TabsTrigger value="activity"><Activity /> Aktivitetslogg</TabsTrigger>
        {has("settings.manage") && <TabsTrigger value="integrations"><Plug /> Integrationer</TabsTrigger>}
        {testCounts && <TabsTrigger value="testdata"><FlaskConical /> Testdata</TabsTrigger>}
      </TabsList>
      {has("settings.manage") && <TabsContent value="company"><CompanyForm initial={settings} canViewCosts={canViewCosts} /></TabsContent>}
      {has("settings.manage") && <TabsContent value="quote"><QuoteAppearance initial={settings} canViewCosts={canViewCosts} /></TabsContent>}
      <TabsContent value="profile"><ProfileForm profile={profile} /></TabsContent>
      {has("users.manage") && <TabsContent value="users"><UsersPanel users={users} roles={roles} userId={userId} /></TabsContent>}
      {has("categories.manage") && <TabsContent value="categories"><CategoriesPanel categories={categories} /></TabsContent>}
      <TabsContent value="activity"><ActivityPanel logs={activity} /></TabsContent>
      {has("settings.manage") && <TabsContent value="integrations"><IntegrationsPanel /></TabsContent>}
      {testCounts && <TabsContent value="testdata"><TestDataPanel counts={testCounts} /></TabsContent>}
    </Tabs>
  );
}

function useSettingsForm(initial: Settings) {
  const [s, setS] = useState(initial);
  const [labor, setLabor] = useState(oreToInput(initial.labor_rate_ore));
  const [laborCost, setLaborCost] = useState(initial.labor_cost_ore === null ? "" : oreToInput(initial.labor_cost_ore));
  const { pending, run } = useAction();
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));
  const save = () => run(() => saveSettings({ ...s, quote_validity_days: Number(s.quote_validity_days), default_vat_rate: Number(s.default_vat_rate), labor_rate_ore: parseSEKToOre(labor) ?? 0, labor_cost_ore: laborCost === "" ? null : parseSEKToOre(laborCost) }));
  return { s, set, labor, setLabor, laborCost, setLaborCost, pending, save };
}

function CompanyForm({ initial, canViewCosts }: { initial: Settings; canViewCosts: boolean }) {
  const f = useSettingsForm(initial);
  const { s, set } = f;
  return (
    <Card>
      <CardHeader><CardTitle>Företagsuppgifter</CardTitle><CardDescription>Visas på offerter, PDF och delningslänkar. Skickade offerter behåller uppgifterna som gällde då.</CardDescription></CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-3">
        <Field label="Företagsnamn"><Input value={s.company_name} onChange={(e) => set({ company_name: e.target.value })} /></Field>
        <Field label="Organisationsnummer"><Input value={s.org_number ?? ""} onChange={(e) => set({ org_number: e.target.value })} /></Field>
        <Field label="Momsregistreringsnummer"><Input value={s.vat_number ?? ""} onChange={(e) => set({ vat_number: e.target.value })} /></Field>
        <Field label="Adress"><Input value={s.address ?? ""} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Postnummer"><Input value={s.postal_code ?? ""} onChange={(e) => set({ postal_code: e.target.value })} /></Field>
        <Field label="Ort"><Input value={s.city ?? ""} onChange={(e) => set({ city: e.target.value })} /></Field>
        <Field label="Telefon"><Input value={s.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="E-post"><Input value={s.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Hemsida"><Input value={s.website ?? ""} onChange={(e) => set({ website: e.target.value })} /></Field>
        <Field label="Bankgiro"><Input value={s.bankgiro ?? ""} onChange={(e) => set({ bankgiro: e.target.value })} /></Field>
        <Field label="Timpris montering exkl. moms"><Input inputMode="decimal" value={f.labor} onChange={(e) => f.setLabor(e.target.value)} /></Field>
        {canViewCosts && <Field label="Intern timkostnad" hint="Används i marginalberäkning. Visas aldrig för kund."><Input inputMode="decimal" value={f.laborCost} onChange={(e) => f.setLaborCost(e.target.value)} /></Field>}
        <div className="md:col-span-3"><Button onClick={f.save} disabled={f.pending}><Save /> Spara</Button></div>
      </CardContent>
    </Card>
  );
}

function QuoteAppearance({ initial, canViewCosts }: { initial: Settings; canViewCosts: boolean }) {
  const f = useSettingsForm(initial);
  const { s, set } = f;
  void canViewCosts;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Grafisk profil</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-40 items-center justify-center rounded-lg border bg-white p-2">{s.logo_url ? <img src={s.logo_url} alt="Logotyp" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-400">Ingen logotyp</span>}</div>
            <div className="flex flex-col gap-2">
              <UploadButton bucket="media" prefix="company" label="Ladda upp logotyp" onUploaded={({ url }) => set({ logo_url: url })} />
              {s.logo_url && <Button size="sm" variant="ghost" onClick={() => set({ logo_url: null })}><Trash2 /> Ta bort</Button>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Profilfärg"><div className="flex gap-2"><input type="color" value={s.primary_color} onChange={(e) => set({ primary_color: e.target.value })} className="h-9 w-12 cursor-pointer rounded border" aria-label="Profilfärg" /><Input value={s.primary_color} onChange={(e) => set({ primary_color: e.target.value })} /></div></Field>
            <Field label="Accentfärg"><div className="flex gap-2"><input type="color" value={s.accent_color} onChange={(e) => set({ accent_color: e.target.value })} className="h-9 w-12 cursor-pointer rounded border" aria-label="Accentfärg" /><Input value={s.accent_color} onChange={(e) => set({ accent_color: e.target.value })} /></div></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={s.show_product_images} onCheckedChange={(v) => set({ show_product_images: v })} /> Visa produktbilder i offerter</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={s.show_vehicle_image} onCheckedChange={(v) => set({ show_vehicle_image: v })} /> Visa fordonsbild i offerter</label>
          <Field label="Inledande text"><Textarea rows={2} value={s.quote_intro ?? ""} onChange={(e) => set({ quote_intro: e.target.value })} /></Field>
          <Field label="Sidfot"><Input value={s.quote_footer ?? ""} onChange={(e) => set({ quote_footer: e.target.value })} /></Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Standardvillkor</CardTitle><CardDescription>Förifylls i nya offerter och kan justeras per offert.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Giltighetstid (dagar)"><Input inputMode="numeric" value={s.quote_validity_days} onChange={(e) => set({ quote_validity_days: Number(e.target.value.replace(/\D/g, "")) || 1 })} /></Field>
            <Field label="Standardmoms %"><Input inputMode="decimal" value={s.default_vat_rate} onChange={(e) => set({ default_vat_rate: parseDecimal(e.target.value) ?? 25 })} /></Field>
          </div>
          <Field label="Betalningsvillkor"><Textarea rows={2} value={s.payment_terms} onChange={(e) => set({ payment_terms: e.target.value })} /></Field>
          <Field label="Leveransvillkor"><Textarea rows={2} value={s.delivery_terms} onChange={(e) => set({ delivery_terms: e.target.value })} /></Field>
          <Field label="Övriga villkor"><Textarea rows={3} value={s.other_terms ?? ""} onChange={(e) => set({ other_terms: e.target.value })} /></Field>
          <Button onClick={f.save} disabled={f.pending}><Save /> Spara</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ProfileForm({ profile }: { profile: { full_name: string; phone: string | null; email: string | null } }) {
  const [p, setP] = useState({ full_name: profile.full_name, phone: profile.phone ?? "" });
  const [pw, setPw] = useState("");
  const { pending, run } = useAction();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Min profil</CardTitle><CardDescription>{profile.email}</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Field label="Namn"><Input value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} /></Field>
          <Field label="Telefon"><Input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
          <Button disabled={pending} onClick={() => run(() => saveProfile(p))}><Save /> Spara</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Lock className="size-4" /> Byt lösenord</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Field label="Nytt lösenord" hint="Minst 10 tecken."><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Button variant="outline" disabled={pending || pw.length < 10} onClick={() => run(() => changePassword(pw), { onSuccess: () => setPw("") })}>Byt lösenord</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function UsersPanel({ users, roles, userId }: { users: UserRow[]; roles: { id: number; key: string; name: string; description: string | null }[]; userId: string }) {
  const { pending, run } = useAction();
  const [invite, setInvite] = useState<{ email: string; name: string; role: "seller" | "admin" | "mechanic" } | null>(null);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div><CardTitle>Användare</CardTitle><CardDescription>Nya konton är inaktiva tills en administratör tilldelar roll. Kostnadsbehörighet kan styras per användare.</CardDescription></div>
          <Button onClick={() => setInvite({ email: "", name: "", role: "seller" })}><Mail /> Bjud in</Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead><TR><TH>Användare</TH><TH>Roll</TH><TH>Inköpspriser & marginaler</TH><TH>Aktiv</TH></TR></THead>
            <TBody>{users.map((u) => (
              <TR key={u.id}>
                <TD><div className="font-medium">{u.full_name || "–"} {u.id === userId && <Badge variant="secondary">Du</Badge>}</div><div className="text-xs text-muted-foreground">{u.email}</div></TD>
                <TD><NativeSelect className="w-40" disabled={pending || u.id === userId} value={u.role_id ?? ""} onChange={(e) => run(() => updateUserAccess(u.id, { role_id: e.target.value ? Number(e.target.value) : null, ...(e.target.value ? {} : { active: false }) }))} aria-label="Roll"><option value="">Ingen roll</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</NativeSelect></TD>
                <TD><NativeSelect className="w-48" disabled={pending || u.role_id === 1} value={u.role_id === 1 ? "yes" : u.can_view_costs === null ? "" : u.can_view_costs ? "yes" : "no"} onChange={(e) => run(() => updateUserAccess(u.id, { can_view_costs: e.target.value === "" ? null : e.target.value === "yes" }))} aria-label="Kostnadsbehörighet"><option value="">Rollens standard</option><option value="yes">Ja, får se</option><option value="no">Nej, dölj</option></NativeSelect></TD>
                <TD><Switch disabled={pending || u.id === userId || !u.role_id} checked={u.active} onCheckedChange={(v) => run(() => updateUserAccess(u.id, { active: v }))} aria-label="Aktiv" /></TD>
              </TR>))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Roller</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">{roles.map((r) => <div key={r.id} className="rounded-lg border p-3 text-sm"><div className="font-medium">{r.name}</div><div className="text-muted-foreground">{r.description}</div></div>)}</CardContent>
      </Card>
      <Dialog open={!!invite} onOpenChange={(o) => !o && setInvite(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Bjud in användare</DialogTitle><DialogDescription>Användaren får ett e-postmeddelande med en länk för att välja lösenord.</DialogDescription></DialogHeader>
          {invite && (
            <div className="grid gap-3">
              <Field label="Namn"><Input value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></Field>
              <Field label="E-post"><Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
              <Field label="Roll"><NativeSelect value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as "seller" })}><option value="seller">Säljare</option><option value="mechanic">Montör</option><option value="admin">Administratör</option></NativeSelect></Field>
            </div>
          )}
          <DialogFooter><Button disabled={pending || !invite?.email} onClick={() => invite && run(() => inviteUser(invite.email, invite.name, invite.role), { onSuccess: () => setInvite(null) })}><Mail /> Skicka inbjudan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CategoriesPanel({ categories }: { categories: Cat[] }) {
  const { pending, run } = useAction();
  const [edit, setEdit] = useState<{ id?: string; name: string; parent_id: string | null } | null>(null);
  const tops = categories.filter((c) => !c.parent_id);
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Artikelkategorier</CardTitle><CardDescription>Kategorier med artiklar kan arkiveras men inte raderas.</CardDescription></div><Button onClick={() => setEdit({ name: "", parent_id: null })}><Plus /> Ny kategori</Button></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tops.map((c) => (
          <div key={c.id} className={`rounded-lg border p-3 ${c.archived ? "opacity-60" : ""}`}>
            <div className="flex items-center gap-1">
              <span className="flex-1 font-medium">{c.name}</span>
              <Button size="icon-sm" variant="ghost" onClick={() => setEdit({ name: "", parent_id: c.id })} aria-label="Ny underkategori"><Plus /></Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setEdit({ id: c.id, name: c.name, parent_id: null })} aria-label="Byt namn"><Pencil /></Button>
              <Button size="icon-sm" variant="ghost" onClick={() => run(() => setCategoryArchived(c.id, !c.archived))} aria-label={c.archived ? "Återställ" : "Arkivera"}>{c.archived ? <ArchiveRestore /> : <Archive />}</Button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {categories.filter((s) => s.parent_id === c.id).map((s) => (
                <button key={s.id} onClick={() => setEdit({ id: s.id, name: s.name, parent_id: c.id })} className={`rounded-full border px-2 py-0.5 text-xs hover:border-primary ${s.archived ? "line-through opacity-60" : ""}`}>{s.name}</button>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit?.id ? "Redigera kategori" : edit?.parent_id ? `Ny underkategori i ${tops.find((t) => t.id === edit.parent_id)?.name}` : "Ny kategori"}</DialogTitle></DialogHeader>
          {edit && <Field label="Namn"><Input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>}
          <DialogFooter>
            {edit?.id && edit.parent_id && <Button variant="outline" onClick={() => { run(() => setCategoryArchived(edit.id!, true)); setEdit(null); }}><Archive /> Arkivera</Button>}
            <Button disabled={pending} onClick={() => edit && run(() => saveCategory(edit), { onSuccess: () => setEdit(null) })}>Spara</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function ActivityPanel({ logs }: { logs: Log[] }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const types = useMemo(() => Array.from(new Set(logs.map((l) => l.entity_type))), [logs]);
  const list = logs.filter((l) => (!type || l.entity_type === type) && (!q || `${l.summary} ${l.profiles?.full_name ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const labels: Record<string, string> = { article: "Artiklar", quote: "Offerter", standard_quote: "Standardofferter", build: "Byggnationer", profile: "Användare", company_settings: "Inställningar", share_link: "Delning", system: "System" };
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center gap-2">
        <CardTitle className="flex-1">Aktivitetslogg</CardTitle>
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök…" className="w-56 pl-9" /></div>
        <NativeSelect className="w-44" value={type} onChange={(e) => setType(e.target.value)} aria-label="Typ"><option value="">Alla typer</option>{types.map((t) => <option key={t} value={t}>{labels[t] ?? t}</option>)}</NativeSelect>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <THead><TR><TH>Tid</TH><TH>Händelse</TH><TH className="hidden md:table-cell">Typ</TH><TH className="hidden md:table-cell">Användare</TH></TR></THead>
          <TBody>{list.map((l) => (
            <TR key={l.id}>
              <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(l.created_at)}</TD>
              <TD>{l.summary}{typeof l.details?.from_ore === "number" && <span className="ml-1 text-xs text-muted-foreground">({formatSEK(l.details.from_ore as number)} → {formatSEK(l.details.to_ore as number)})</span>}</TD>
              <TD className="hidden md:table-cell"><Badge variant="secondary">{labels[l.entity_type] ?? l.entity_type}</Badge></TD>
              <TD className="hidden md:table-cell text-muted-foreground">{l.profiles?.full_name ?? (l.details?.test_data ? "Testdata" : "System")}</TD>
            </TR>))}
          </TBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function IntegrationsPanel() {
  const items = [
    ["Fortnox", "Överför accepterade offerter som order/faktura och synka kunder."],
    ["Fordonsuppgifter via regnr", "Hämta märke, modell och årsmodell automatiskt från registreringsnummer."],
    ["Leverantörernas artikelregister", "Importera artiklar och priser direkt från leverantörer."],
    ["Automatiska prisuppdateringar", "Uppdatera inköpspriser löpande. Publicerade standardofferter påverkas inte."],
    ["Outlook och e-post", "Skicka offerter och delningslänkar direkt från plattformen."],
    ["AI-baserade offertförslag", "Föreslå artiklar utifrån fordonsmodellens monteringshistorik."],
    ["Lagerhantering", "Lagersaldo per artikel och reservation vid byggnation."],
    ["Tidrapportering", "Rapportera arbetstid per byggnation och montör."],
  ];
  return (
    <Card>
      <CardHeader><CardTitle>Integrationer</CardTitle><CardDescription>Arkitekturen är förberedd för följande integrationer. De är inte aktiverade i första versionen.</CardDescription></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">{items.map(([t, d]) => (
        <div key={t} className="flex items-start gap-3 rounded-lg border p-3 text-sm"><Plug className="mt-0.5 size-4 text-muted-foreground" /><div className="flex-1"><div className="font-medium">{t}</div><div className="text-muted-foreground">{d}</div></div><Badge variant="gray">Planerad</Badge></div>
      ))}</CardContent>
    </Card>
  );
}

function TestDataPanel({ counts }: { counts: { articles: number; quotes: number; builds: number; customers: number } }) {
  const { pending, run } = useAction();
  const [confirmText, setConfirmText] = useState("");
  const total = counts.articles + counts.quotes + counts.builds + counts.customers;
  return (
    <Card className="border-destructive/30">
      <CardHeader><CardTitle className="flex items-center gap-2"><FlaskConical className="size-4" /> Testdata</CardTitle><CardDescription>All demonstrationsdata är märkt som testdata. Radering påverkar inte riktig kunddata – poster som används av riktig data behålls.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Object.entries({ Artiklar: counts.articles, Offerter: counts.quotes, Byggnationer: counts.builds, Kunder: counts.customers }).map(([l, v]) => <div key={l} className="rounded-lg border p-3"><div className="text-sm text-muted-foreground">{l}</div><div className="text-xl font-semibold tabular">{v}</div></div>)}</div>
        {total > 0 ? (
          <div className="flex flex-wrap items-end gap-2">
            <Field label='Skriv "RADERA" för att bekräfta'><Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="w-48" /></Field>
            <Button variant="destructive" disabled={pending || confirmText !== "RADERA"} onClick={() => run(() => deleteTestData(), { onSuccess: () => setConfirmText("") })}><Trash2 /> Radera all testdata</Button>
          </div>
        ) : <p className="text-sm text-muted-foreground">Ingen testdata finns kvar.</p>}
      </CardContent>
    </Card>
  );
}
