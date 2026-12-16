import crypto from "node:crypto";
import { buildNew } from "./analytics-neu";
import { kv } from "./store";

/**
 * Eigene, cookielose Besuchermessung.
 * - Kein Cookie, kein lokaler Speicher. Ein Besucher ist ein Hash aus IP, Browser und Tagessalz. Die IP selbst wird nie gespeichert,
 *   der Hash ändert sich täglich und lässt sich nicht zurückrechnen. Eine "Sitzung" ist deshalb ein Besucher an einem Tag.
 * - Gespeichert wird in Neon (Tabellen an_pv, an_ev, an_conf). Ohne DATABASE_URL liegt alles nur im Arbeitsspeicher.
 * - Die Auswertung rechnet im Speicher über den gewählten Zeitraum.
 * shortcut: lädt alle Zeilen des Zeitraums, gut bis einige hunderttausend Seitenaufrufe, danach Auswertung in SQL.
 */

export type Pv = { pid: string; at: string; vid: string; path: string; ref: string; camp: string; src: string; med: string; dev: string; country: string; dur: number; scroll: number };
export type Ev = { at: string; pid: string; vid: string; type: string; label: string; path: string };
export type Conf = { cid: string; vid: string; at: string; upd: string; camp: string; sel: Record<string, unknown>; step: string; steps: string[]; monthly: number | null; submitted: boolean };
export type Campaign = { slug: string; name: string; target: string; note: string; created: string };

type Rows = { pvs: Pv[]; evs: Ev[]; confs: Conf[] };
interface Store {
  addPv(p: Pv): Promise<void>;
  leave(pid: string, dur: number, scroll: number): Promise<void>;
  addEv(e: Ev): Promise<void>;
  saveConf(c: Conf): Promise<void>;
  range(sinceIso: string): Promise<Rows>;
  purge(beforeIso: string): Promise<number>;
}

class MemoryStore implements Store {
  pvs = new Map<string, Pv>();
  evs: Ev[] = [];
  confs = new Map<string, Conf>();
  async addPv(p: Pv) { this.pvs.set(p.pid, p); }
  async leave(pid: string, dur: number, scroll: number) {
    const p = this.pvs.get(pid);
    if (p) { p.dur = Math.max(p.dur, dur); p.scroll = Math.max(p.scroll, scroll); }
  }
  async addEv(e: Ev) { this.evs.push(e); }
  async saveConf(c: Conf) {
    const old = this.confs.get(c.cid);
    this.confs.set(c.cid, old ? { ...c, at: old.at, submitted: old.submitted || c.submitted, steps: [...new Set([...old.steps, ...c.steps])] } : c);
  }
  async range(since: string) {
    return { pvs: [...this.pvs.values()].filter((x) => x.at >= since), evs: this.evs.filter((x) => x.at >= since), confs: [...this.confs.values()].filter((x) => x.at >= since) };
  }
  async purge(before: string) {
    let n = 0;
    for (const [k, v] of this.pvs) if (v.at < before) { this.pvs.delete(k); n++; }
    for (const [k, v] of this.confs) if (v.at < before) { this.confs.delete(k); n++; }
    const keep = this.evs.filter((x) => x.at >= before);
    n += this.evs.length - keep.length;
    this.evs = keep;
    return n;
  }
}

class NeonStore implements Store {
  private sql: any;
  private ready: Promise<void> | null = null;
  constructor(private url: string) {}
  private async db() {
    if (!this.sql) {
      const { neon } = await import("@neondatabase/serverless");
      this.sql = neon(this.url);
    }
    if (!this.ready) {
      const s = this.sql;
      this.ready = (async () => {
        await s`create table if not exists an_pv (pid text primary key, at timestamptz not null, vid text not null, path text not null, ref text not null default '', camp text not null default '', src text not null default '', med text not null default '', dev text not null default '', country text not null default '', dur int not null default 0, scroll int not null default 0)`;
        await s`create index if not exists an_pv_at on an_pv (at)`;
        await s`create table if not exists an_ev (id bigserial primary key, at timestamptz not null, pid text not null, vid text not null, type text not null, label text not null, path text not null default '')`;
        await s`create index if not exists an_ev_at on an_ev (at)`;
        await s`create table if not exists an_conf (cid text primary key, vid text not null, at timestamptz not null, upd timestamptz not null, camp text not null default '', sel jsonb not null, step text not null default '', steps text[] not null default '{}', monthly numeric, submitted boolean not null default false)`;
        await s`create index if not exists an_conf_at on an_conf (at)`;
      })();
    }
    await this.ready;
    return this.sql;
  }
  async addPv(p: Pv) {
    const s = await this.db();
    await s`insert into an_pv (pid, at, vid, path, ref, camp, src, med, dev, country) values (${p.pid}, ${p.at}, ${p.vid}, ${p.path}, ${p.ref}, ${p.camp}, ${p.src}, ${p.med}, ${p.dev}, ${p.country}) on conflict (pid) do nothing`;
  }
  async leave(pid: string, dur: number, scroll: number) {
    const s = await this.db();
    await s`update an_pv set dur = greatest(dur, ${dur}), scroll = greatest(scroll, ${scroll}) where pid = ${pid}`;
  }
  async addEv(e: Ev) {
    const s = await this.db();
    await s`insert into an_ev (at, pid, vid, type, label, path) values (${e.at}, ${e.pid}, ${e.vid}, ${e.type}, ${e.label}, ${e.path})`;
  }
  async saveConf(c: Conf) {
    const s = await this.db();
    await s`insert into an_conf (cid, vid, at, upd, camp, sel, step, steps, monthly, submitted) values (${c.cid}, ${c.vid}, ${c.at}, ${c.upd}, ${c.camp}, ${JSON.stringify(c.sel)}::jsonb, ${c.step}, ${c.steps}, ${c.monthly}, ${c.submitted})
      on conflict (cid) do update set upd = excluded.upd, sel = excluded.sel, step = excluded.step, monthly = excluded.monthly,
        steps = (select coalesce(array_agg(distinct x), '{}') from unnest(an_conf.steps || excluded.steps) x),
        submitted = an_conf.submitted or excluded.submitted`;
  }
  async range(since: string): Promise<Rows> {
    const s = await this.db();
    const [pvs, evs, confs] = await Promise.all([
      s`select pid, at, vid, path, ref, camp, src, med, dev, country, dur, scroll from an_pv where at >= ${since} order by at`,
      s`select at, pid, vid, type, label, path from an_ev where at >= ${since} order by at`,
      s`select cid, vid, at, upd, camp, sel, step, steps, monthly, submitted from an_conf where at >= ${since} order by at`,
    ]);
    const iso = (d: unknown) => new Date(d as string).toISOString();
    return {
      pvs: pvs.map((r: any) => ({ ...r, at: iso(r.at) })),
      evs: evs.map((r: any) => ({ ...r, at: iso(r.at) })),
      confs: confs.map((r: any) => ({ ...r, at: iso(r.at), upd: iso(r.upd), monthly: r.monthly === null ? null : Number(r.monthly) })),
    };
  }
  async purge(before: string) {
    const s = await this.db();
    const a = await s`delete from an_pv where at < ${before} returning pid`;
    const b = await s`delete from an_ev where at < ${before} returning id`;
    const c = await s`delete from an_conf where at < ${before} returning cid`;
    return a.length + b.length + c.length;
  }
}

const g = globalThis as unknown as { __an?: Store };
export function store(): Store {
  if (!g.__an) g.__an = process.env.DATABASE_URL ? new NeonStore(process.env.DATABASE_URL) : new MemoryStore();
  return g.__an;
}

// ---------- Aufnahme ----------

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|meta-external|facebot|whatsapp|telegram|skype|slackbot|discord|twitterbot|linkedinbot|embedly|curl|wget|lighthouse|pingdom|uptime|monitor|python|node-fetch|axios/i;
export const isBot = (ua: string) => !ua || BOT.test(ua);

const secret = () => process.env.ANALYTICS_SALT || process.env.PORTAL_SECRET || process.env.DATABASE_URL || "nur-fuer-die-lokale-entwicklung";

/** Besucherkennung für einen Tag. Nicht umkehrbar, ändert sich täglich. */
export function visitorId(ip: string, ua: string, now = new Date()): string {
  return crypto.createHash("sha256").update(`${secret()}|${now.toISOString().slice(0, 10)}|${ip}|${ua}`).digest("hex").slice(0, 16);
}

const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n);
const num = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const idOk = (v: unknown) => /^[a-z0-9]{6,32}$/i.test(String(v ?? ""));
const device = (w: number) => (w > 0 && w < 700 ? "Handy" : w < 1100 ? "Tablet" : "Computer");

function refHost(ref: string, own: string): string {
  try {
    const h = new URL(ref).hostname.replace(/^www\./, "");
    return h === own.replace(/^www\./, "") || h.endsWith("onmedia-edit.de") ? "" : h;
  } catch { return ""; }
}

/** Nimmt eine Meldung aus dem Browser entgegen. Unbrauchbares wird still verworfen. */
export async function record(body: any, vid: string, country: string, host: string): Promise<void> {
  const type = String(body?.t ?? "");
  const at = new Date().toISOString();
  const st = store();
  if (type === "pv" && idOk(body.pid)) {
    const q = new URLSearchParams(clip(body.q, 400));
    const path = clip(body.path, 120);
    if (!path.startsWith("/")) return;
    await st.addPv({
      pid: body.pid, at, vid, path, ref: refHost(clip(body.ref, 300), host),
      camp: clip(q.get("c") || q.get("utm_campaign"), 60).toLowerCase(), src: clip(q.get("utm_source"), 60).toLowerCase(), med: clip(q.get("utm_medium"), 60).toLowerCase(),
      dev: device(Number(body.w) || 0), country: clip(country, 2).toUpperCase(), dur: 0, scroll: 0,
    });
  } else if (type === "leave" && idOk(body.pid)) {
    await st.leave(body.pid, num(body.dur, 6 * 3600), num(body.scroll, 100));
  } else if (type === "ev" && idOk(body.pid)) {
    const kind = body.k === "sec" ? "sec" : body.k === "submit" ? "submit" : body.k === "evt" ? "evt" : body.k === "kfg" ? "kfg" : "click";
    await st.addEv({ at, pid: body.pid, vid, type: kind, label: clip(body.label, kind === "evt" ? 160 : kind === "kfg" ? 700 : 80), path: clip(body.path, 120) });
  } else if (type === "batch" && idOk(body.pid) && Array.isArray(body.items)) {
    const path = clip(body.path, 120);
    await Promise.all(body.items.slice(0, 25).filter((x: unknown) => typeof x === "string" && x).map((x: string) => st.addEv({ at, pid: body.pid, vid, type: "nw", label: clip(x, 400), path })));
  } else if (type === "conf" && idOk(body.cid)) {
    const sel = body.sel && typeof body.sel === "object" ? body.sel : {};
    if (JSON.stringify(sel).length > 4000) return;
    const q = new URLSearchParams(clip(body.q, 400));
    await st.saveConf({
      cid: body.cid, vid, at, upd: at, camp: clip(q.get("c") || q.get("utm_campaign"), 60).toLowerCase(), sel,
      step: clip(body.step, 20), steps: Array.isArray(body.steps) ? body.steps.slice(0, 12).map((s: unknown) => clip(s, 20)) : [],
      monthly: Number.isFinite(Number(body.monthly)) && body.monthly !== null ? Number(body.monthly) : null, submitted: body.submitted === true,
    });
  }
}

export async function purgeAnalytics(months: number): Promise<number> {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - months);
  return store().purge(d.toISOString());
}

// ---------- Kampagnen ----------

const K_CAMP = "analytics:campaigns";
export const listCampaigns = async () => (await kv().get<Campaign[]>(K_CAMP)) ?? [];

export function cleanCampaigns(input: unknown): Campaign[] | string {
  if (!Array.isArray(input) || input.length > 200) return "Ungültige Liste.";
  const seen = new Set<string>();
  const out: Campaign[] = [];
  for (const c of input) {
    const slug = String(c?.slug ?? "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)) return `Kürzel "${slug}" ist ungültig. Erlaubt sind 2 bis 40 Kleinbuchstaben, Ziffern und Bindestriche.`;
    if (seen.has(slug)) return `Kürzel "${slug}" gibt es doppelt.`;
    seen.add(slug);
    let target = String(c?.target ?? "/").trim() || "/";
    if (!target.startsWith("/") || target.startsWith("//")) target = "/";
    out.push({ slug, name: clip(c?.name, 80).trim() || slug, target: target.slice(0, 120), note: clip(c?.note, 200), created: clip(c?.created, 30) || new Date().toISOString() });
  }
  return out;
}

export const saveCampaigns = (c: Campaign[]) => kv().set(K_CAMP, c);

// ---------- Auswertung ----------

const berlinDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
const top = (m: Map<string, number>, n = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, count]) => ({ label, count }));
const bump = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);

export type Labels = Record<string, string>;
const EFFORT: Labels = { simple: "einfach", medium: "mittel", complex: "aufwendig", premium: "sehr aufwendig", none: "keine" };

/** Kurze Beschreibung einer Konfiguration, lesbar für Menschen. */
export function describeSelection(sel: any, labels: Labels = {}): string[] {
  const L = (id: unknown) => labels[String(id)] ?? EFFORT[String(id)] ?? String(id);
  const out: string[] = [];
  if (sel && Array.isArray(sel.platforms) && "multi" in sel) { // Konfigurator V3
    out.push(`Plattformen: ${sel.platforms.join(", ") || "keine"}${sel.white ? ", White Label" : ""}`);
    if (sel.billing === "bedarf") out.push("Abrechnung: Nach Bedarf");
    out.push(`Menge: ${sel.qtyShort} Kurz, ${sel.qtyLong} Lang à ${sel.longMinutes} Min.`);
    const x = [sel.multi && "mehrere Aufnahmen", sel.effect !== "calm" && `Wirkung ${sel.effect}`, sel.subs !== "none" && `Untertitel ${sel.subs}`, sel.overlay !== "none" && `Einblendungen ${sel.overlay}`,
      sel.tone && "Ton", sel.music && "Musik", sel.sfx && "Soundeffekte", sel.color && "Color", sel.thumbs > 0 && `${sel.thumbs} Thumbnails`, sel.publish && "Veröffentlichung",
      sel.clips && "Kurzclips", sel.express && "Express", sel.consulting && "Monatliche Beratung", sel.onboardingExt && "Onboarding erweitert"].filter(Boolean);
    if (x.length) out.push(`Dazu: ${x.join(", ")}`);
    return out;
  }
  if (sel?.art) { // Konfigurator V2
    if (sel.art !== "long") out.push(`Kurzvideos: ${sel.qtyShort} pro Monat`);
    if (sel.art !== "short") out.push(`Langvideos: ${sel.qtyLong} pro Monat à ${sel.longMinutes} Min.`);
    out.push(`Material ${sel.material}, Look ${sel.look}`);
    if (Array.isArray(sel.types) && sel.types.length) out.push(`Nutzung: ${sel.types.join(", ")}`);
    if (Array.isArray(sel.options) && sel.options.length) out.push(`Dazu: ${sel.options.join(", ")}${sel.platforms?.length ? ` (${sel.platforms.join(", ")})` : ""}`);
    return out;
  }
  if (sel?.kinds?.short) out.push(`Kurzvideos: ${sel.qtyShort} pro Monat, Aufwand ${L(sel.effortShort)}`);
  if (sel?.kinds?.long) out.push(`Langvideos: ${sel.qtyLong} pro Monat à ${sel.longMinutes} Min., Aufwand ${L(sel.effortLong)}`);
  if (Array.isArray(sel?.types) && sel.types.length) out.push(`Art: ${sel.types.map(L).join(", ")}`);
  const opts: string[] = [];
  if (sel?.subtitles && sel.subtitles !== "none") opts.push(`Untertitel ${L(sel.subtitles)}`);
  if (sel?.animation && sel.animation !== "none") opts.push(`Animation ${L(sel.animation)}`);
  if (sel?.thumbnails > 0) opts.push(`${sel.thumbnails} Thumbnails`);
  if (sel?.thumbShort) opts.push("Vorschaubild");
  if (sel?.colorGrading) opts.push("Farbkorrektur");
  if (sel?.soundDesign) opts.push("Sounddesign");
  if (sel?.publishing) opts.push(`Veröffentlichung${Array.isArray(sel.platforms) && sel.platforms.length ? ` (${sel.platforms.map(L).join(", ")})` : ""}`);
  if (sel?.consulting) opts.push("Beratung");
  if (sel?.onboardingExtended) opts.push("Erweitertes Onboarding");
  if (sel?.express) opts.push("Express");
  if (opts.length) out.push(`Dazu: ${opts.join(", ")}`);
  return out;
}

/** Benannte Ereignisse: Label "name|ort=hero|preis=98". Gezählt wird nach Name und erstem Merkmal (ohne Zahlen). */
export function eventKey(label: string): string {
  const [name, ...kv] = label.split("|");
  const pick = ["grund", "ort", "ziel", "option", "schritt", "look", "probe", "modus", "an"].map((k) => kv.find((x) => x.startsWith(k + "="))).find(Boolean);
  return pick ? `${name} · ${pick.split("=")[1]}` : name;
}

export type Stats = ReturnType<typeof buildStats>;

/** Roboter, die die Nutzer-Agent-Prüfung umgehen: mehrere Klicks in derselben Sekunde (kein Mensch klickt 3 Links gleichzeitig). */
export function botVisitors(evs: Ev[]): Set<string> {
  const perSecond = new Map<string, number>();
  for (const e of evs) if (e.type === "click") bump(perSecond, `${e.vid}|${e.at.slice(0, 19)}`);
  return new Set([...perSecond.entries()].filter(([, n]) => n >= 3).map(([k]) => k.split("|")[0]));
}

export function buildStats(rows: Rows, campaigns: Campaign[], days: number, labels: Labels = {}) {
  const botVids = botVisitors(rows.evs);
  const pvs = rows.pvs.filter((p) => !botVids.has(p.vid));
  const evs = rows.evs.filter((e) => !botVids.has(e.vid));
  const confs = rows.confs.filter((c) => !botVids.has(c.vid));
  const botPageviews = rows.pvs.length - pvs.length;
  const campName = new Map(campaigns.map((c) => [c.slug, c.name]));

  // Pro Besucher (= Sitzung): erste Quelle, Aufrufe, Dauer, Klicks
  type Sess = { vid: string; first: string; pvs: number; dur: number; clicks: number; channel: string; campaign: boolean; conf: boolean; submitted: boolean };
  const sessions = new Map<string, Sess>();
  const channelOf = (p: { camp: string; src: string; med: string; ref: string }) => {
    if (p.camp && campName.has(p.camp)) return { label: campName.get(p.camp)!, campaign: true };
    const utm = [p.src, p.med, p.camp].filter(Boolean).join(" / ");
    if (utm) return { label: utm, campaign: true };
    return { label: p.ref || "Direkt", campaign: false };
  };
  for (const p of pvs) {
    let s = sessions.get(p.vid);
    if (!s) {
      const ch = channelOf(p);
      s = { vid: p.vid, first: p.at, pvs: 0, dur: 0, clicks: 0, channel: ch.label, campaign: ch.campaign, conf: false, submitted: false };
      sessions.set(p.vid, s);
    } else if (!s.campaign && (p.camp || p.src)) {
      // Kampagne gewinnt, auch wenn der erste Aufruf noch ohne Parameter war
      const ch = channelOf(p);
      s.channel = ch.label; s.campaign = true;
    }
    s.pvs++; s.dur += p.dur;
  }
  for (const e of evs) { const s = sessions.get(e.vid); if (s && e.type === "click") s.clicks++; if (s && e.type === "submit") s.submitted = true; }
  for (const c of confs) {
    const s = sessions.get(c.vid);
    if (s) { s.conf = true; if (c.submitted) s.submitted = true; }
  }
  // /danke allein zählt nicht: die Seite kann man auch direkt aufrufen. Gezählt wird nur ein echtes Absenden (submit-Ereignis oder abgeschickter Konfigurator).

  const all = [...sessions.values()];
  // Aktiv: mindestens 3 Sekunden, ein Klick oder ein Scroll. Der Rest ist Sofort-Abbruch oder nicht erkannte Technik.
  const scrolled = new Set(pvs.filter((p) => p.scroll > 0).map((p) => p.vid));
  const active = all.filter((s) => s.dur >= 3 || s.clicks > 0 || scrolled.has(s.vid)).length;
  const bounced = all.filter((s) => s.pvs === 1 && s.clicks === 0 && s.dur < 15).length;

  // Zeitverlauf (jeder Tag im Zeitraum, auch leere)
  const perDay = new Map<string, { pageviews: number; sessions: number }>();
  for (let i = days - 1; i >= 0; i--) perDay.set(berlinDay(new Date(Date.now() - i * 86400000).toISOString()), { pageviews: 0, sessions: 0 });
  for (const p of pvs) { const d = perDay.get(berlinDay(p.at)); if (d) d.pageviews++; }
  for (const s of all) { const d = perDay.get(berlinDay(s.first)); if (d) d.sessions++; }

  const pages = new Map<string, { views: number; dur: number[]; scroll: number[] }>();
  for (const p of pvs) {
    const x = pages.get(p.path) ?? { views: 0, dur: [], scroll: [] };
    x.views++; if (p.dur > 0) x.dur.push(p.dur); if (p.scroll > 0) x.scroll.push(p.scroll);
    pages.set(p.path, x);
  }

  const channels = new Map<string, { label: string; campaign: boolean; sessions: number; pageviews: number; dur: number[]; conf: number; submitted: number }>();
  for (const s of all) {
    const c = channels.get(s.channel) ?? { label: s.channel, campaign: s.campaign, sessions: 0, pageviews: 0, dur: [], conf: 0, submitted: 0 };
    c.sessions++; c.pageviews += s.pvs; c.dur.push(s.dur); if (s.conf) c.conf++; if (s.submitted) c.submitted++;
    channels.set(s.channel, c);
  }
  // Kampagnen ohne Besuch trotzdem zeigen, damit man sieht, dass noch nichts ankommt
  for (const c of campaigns) if (!channels.has(c.name)) channels.set(c.name, { label: c.name, campaign: true, sessions: 0, pageviews: 0, dur: [], conf: 0, submitted: 0 });

  const clicks = new Map<string, number>();
  const named = new Map<string, number>();
  const sections = new Map<string, Set<string>>();
  for (const e of evs) {
    if (e.type === "click") bump(clicks, e.label);
    if (e.type === "evt") bump(named, eventKey(e.label));
    if (e.type === "sec") { const s = sections.get(e.label) ?? new Set(); s.add(e.vid); sections.set(e.label, s); }
  }
  const dev = new Map<string, number>(); const country = new Map<string, number>();
  const seen = new Set<string>();
  for (const p of pvs) { if (seen.has(p.vid)) continue; seen.add(p.vid); bump(dev, p.dev || "?"); if (p.country) bump(country, p.country); }

  // Konfigurator
  const stepCount = new Map<string, number>();
  const choices = { kinds: new Map<string, number>(), effort: new Map<string, number>(), options: new Map<string, number>() };
  const monthly: number[] = [];
  for (const c of confs) {
    for (const s of c.steps) bump(stepCount, s);
    const sel: any = c.sel;
    if (sel?.kinds?.short) bump(choices.kinds, "Kurzvideos");
    if (sel?.kinds?.long) bump(choices.kinds, "Langvideos");
    if (sel?.kinds?.short) bump(choices.effort, `Kurz: ${EFFORT[sel.effortShort] ?? sel.effortShort}`);
    if (sel?.kinds?.long) bump(choices.effort, `Lang: ${EFFORT[sel.effortLong] ?? sel.effortLong}`);
    for (const o of describeSelection(sel, labels).slice(-1)) if (o.startsWith("Dazu: ")) for (const x of o.slice(6).split(", ")) bump(choices.options, x.replace(/ \(.*\)$/, ""));
    if (c.monthly !== null) monthly.push(c.monthly);
  }
  // Abrechnung: Umschalter, Anteil der Anfragen je Modus, Abbruch nach Wechsel auf "Nach Bedarf", geschätzte Menge
  const kv = (label: string, k: string) => label.split("|").find((x) => x.startsWith(k + "="))?.slice(k.length + 1);
  const toBedarf = new Set<string>(); let toggles = 0; const estimates: number[] = [];
  for (const e of evs) {
    if (e.type !== "evt") continue;
    if (e.label.startsWith("konfigBillingToggle")) { toggles++; if (kv(e.label, "modus") === "bedarf") toBedarf.add(e.vid); }
    if (e.label.startsWith("konfigBedarfMenge")) { const n = Number(kv(e.label, "menge")); if (n > 0) estimates.push(n); }
  }
  const isBedarf = (c: { sel: any }) => c.sel?.billing === "bedarf";
  const bedarfConfs = confs.filter(isBedarf), monatConfs = confs.filter((c) => !isBedarf(c));
  const switchedConfs = confs.filter((c) => toBedarf.has(c.vid));
  const billing = {
    toggles, switchers: toBedarf.size,
    monat: { started: monatConfs.length, submitted: monatConfs.filter((c) => c.submitted).length },
    bedarf: { started: bedarfConfs.length, submitted: bedarfConfs.filter((c) => c.submitted).length },
    leftAfterSwitch: { switched: new Set(switchedConfs.map((c) => c.vid)).size, left: new Set(switchedConfs.filter((c) => !c.submitted).map((c) => c.vid)).size },
    estimateAvg: estimates.length ? Math.round((estimates.reduce((a, b) => a + b, 0) / estimates.length) * 10) / 10 : null,
    estimates: [["1 bis 5", 1, 5], ["6 bis 10", 6, 10], ["11 bis 20", 11, 20], ["über 20", 21, 1e9]].map(([label, lo, hi]) => ({ label: label as string, count: estimates.filter((n) => n >= (lo as number) && n <= (hi as number)).length })),
  };
  const sessOf = (vid: string) => sessions.get(vid);
  const recent = [...confs].sort((a, b) => b.upd.localeCompare(a.upd)).slice(0, 60).map((c) => ({
    cid: c.cid, at: c.at, upd: c.upd, channel: sessOf(c.vid)?.channel ?? (c.camp ? (campName.get(c.camp) ?? c.camp) : "Direkt"),
    step: c.step, steps: c.steps, monthly: c.monthly, submitted: c.submitted,
    seconds: Math.max(0, Math.round((Date.parse(c.upd) - Date.parse(c.at)) / 1000)), summary: describeSelection(c.sel, labels),
  }));

  return {
    days,
    totals: {
      pageviews: pvs.length, sessions: all.length, active, bots: botVids.size, botPageviews, avgSeconds: avg(all.map((s) => s.dur)), bounceRate: all.length ? Math.round((bounced / all.length) * 100) : 0,
      confStarted: confs.length, confSubmitted: confs.filter((c) => c.submitted).length, requests: all.filter((s) => s.submitted).length,
    },
    series: [...perDay.entries()].map(([day, v]) => ({ day, ...v })),
    pages: [...pages.entries()].sort((a, b) => b[1].views - a[1].views).slice(0, 15).map(([path, x]) => ({ path, views: x.views, avgSeconds: avg(x.dur), avgScroll: avg(x.scroll) })),
    channels: [...channels.values()].sort((a, b) => b.sessions - a.sessions).map((c) => ({ label: c.label, campaign: c.campaign, sessions: c.sessions, pageviews: c.pageviews, avgSeconds: avg(c.dur), confStarted: c.conf, requests: c.submitted })),
    clicks: top(clicks, 40),
    events: top(named, 60),
    sections: [...sections.entries()].map(([label, s]) => ({ label, count: s.size })).sort((a, b) => b.count - a.count),
    devices: top(dev), countries: top(country, 8),
    neu: buildNew(pvs, evs, (vid) => sessions.get(vid)?.channel ?? "Direkt"),
    conf: {
      steps: [...stepCount.entries()].map(([id, count]) => ({ id, count })),
      kinds: top(choices.kinds), effort: top(choices.effort), options: top(choices.options, 12),
      billing,
      avgMonthly: monthly.length ? Math.round(monthly.reduce((a, b) => a + b, 0) / monthly.length) : null,
      recent,
    },
  };
}

export async function stats(days: number, labels: Labels = {}) {
  const d = Math.max(1, Math.min(365, Math.round(days) || 30));
  const since = new Date(Date.now() - d * 86400000).toISOString();
  return buildStats(await store().range(since), await listCampaigns(), d, labels);
}
