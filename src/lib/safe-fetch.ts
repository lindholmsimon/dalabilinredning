import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { isPrivateIp as isPrivate } from "./ip";

// Hämtar externa URL:er utan att kunna nå interna nätverk (skydd mot SSRF).
async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Endast http- och https-länkar stöds");
  if (url.username || url.password) throw new Error("Länken får inte innehålla inloggningsuppgifter");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Ogiltig port i länken");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Länken pekar på ett internt nätverk");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error("Länken pekar på ett internt nätverk");
}

export async function safeFetch(input: string, opts: { accept: string; maxBytes: number; timeoutMs?: number }) {
  let url = new URL(input);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DalaBilinredningBot/1.0; produktinformation)", Accept: opts.accept, "Accept-Language": "sv-SE,sv;q=0.9,en;q=0.8" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { url = new URL(res.headers.get("location")!, url); continue; }
    if (!res.ok) throw new Error(`Sidan svarade med felkod ${res.status}`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > opts.maxBytes) throw new Error("Filen är för stor");
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > opts.maxBytes) { await reader.cancel(); throw new Error("Filen är för stor"); }
        chunks.push(value);
      }
    }
    return { url: url.toString(), contentType: res.headers.get("content-type") ?? "", body: Buffer.concat(chunks) };
  }
  throw new Error("För många omdirigeringar");
}
