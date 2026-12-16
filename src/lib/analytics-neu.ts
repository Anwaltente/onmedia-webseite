import type { Ev, Pv } from "./analytics";
import { N } from "./new-texts";

/** Auswertung der neuen Startseite: Trichter, Quellen, Verhalten, Formular, Geschwindigkeit, Wiederkehrer. Liest nur die Ereignisse der Startseite (evt: cta_click, form_open, form_submit, nw: Feinmessung). */
const kv = (label: string, k: string) => label.split("|").find((x) => x.startsWith(k + "="))?.slice(k.length + 1) ?? "";
const name = (label: string) => label.split("|")[0];
const num = (label: string, k: string) => { const v = Number(kv(label, k)); return Number.isFinite(v) ? v : 0; };
const bump = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const top = (m: Map<string, number>, n = 12) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, count]) => ({ label, count }));
const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
const p75 = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * 0.75))]; };
const set = <K,>(m: Map<K, Set<string>>, k: K, v: string) => { const s = m.get(k) ?? new Set<string>(); s.add(v); m.set(k, s); };

export function buildNew(pvs: Pv[], evs: Ev[], channelOf: (vid: string) => string) {
  const home = pvs.filter((p) => p.path === "/");
  const visitors = new Set(home.map((p) => p.vid));
  const devOf = new Map(home.map((p) => [p.vid, p.dev]));
  const named = (n: string) => evs.filter((e) => e.type === "evt" && name(e.label) === n && visitors.has(e.vid));
  const nwEv = (n: string) => evs.filter((e) => e.type === "nw" && name(e.label) === n);

  const clicks = named("cta_click"), opens = named("form_open"), subs = named("form_submit");
  const vids = (a: Ev[]) => new Set(a.map((e) => e.vid));
  const funnel = [
    { label: "Besucher der Startseite", count: visitors.size },
    { label: "Button geklickt", count: vids(clicks).size },
    { label: "Formular geöffnet", count: vids(opens).size },
    { label: "Anfrage abgeschickt", count: vids(subs).size },
  ];

  const byStelle = new Map<string, { clicks: number; vids: Set<string>; opens: number }>();
  for (const e of clicks) { const k = kv(e.label, "stelle") || "?"; const x = byStelle.get(k) ?? { clicks: 0, vids: new Set<string>(), opens: 0 }; x.clicks++; x.vids.add(e.vid); byStelle.set(k, x); }
  for (const e of opens) { const k = kv(e.label, "stelle") || "?"; const x = byStelle.get(k) ?? { clicks: 0, vids: new Set<string>(), opens: 0 }; x.opens++; byStelle.set(k, x); }
  const stellen = [...byStelle.entries()].map(([label, x]) => ({ label, clicks: x.clicks, visitors: x.vids.size, opens: x.opens })).sort((a, b) => b.clicks - a.clicks);

  const paketClicks = new Map<string, number>(), zg = new Map<string, number>(), paketSub = new Map<string, number>(), quelle = new Map<string, number>();
  for (const e of clicks) { const p = kv(e.label, "paket"); if (p && p !== "keins") bump(paketClicks, p); }
  for (const e of subs) {
    bump(zg, kv(e.label, "zielgruppe") || "offen"); bump(paketSub, kv(e.label, "paket") || "offen");
    bump(quelle, [kv(e.label, "utm_source"), kv(e.label, "utm_medium"), kv(e.label, "utm_campaign")].filter(Boolean).join(" / ") || channelOf(e.vid));
  }

  // Quellen: Besucher, Klicker, Anfragen je Kanal
  const ch = new Map<string, { v: Set<string>; c: Set<string>; s: Set<string> }>();
  const chOf = (vid: string) => { const k = channelOf(vid); const x = ch.get(k) ?? { v: new Set<string>(), c: new Set<string>(), s: new Set<string>() }; ch.set(k, x); return x; };
  for (const v of visitors) chOf(v).v.add(v);
  for (const e of clicks) chOf(e.vid).c.add(e.vid);
  for (const e of subs) chOf(e.vid).s.add(e.vid);
  const sources = [...ch.entries()].map(([label, x]) => ({ label, visitors: x.v.size, clickers: x.c.size, requests: x.s.size })).sort((a, b) => b.visitors - a.visitors).slice(0, 20);

  const devs = new Map<string, { v: number; c: Set<string>; s: Set<string> }>();
  for (const [vid, d] of devOf) { const x = devs.get(d) ?? { v: 0, c: new Set(), s: new Set() }; x.v++; devs.set(d, x); void vid; }
  for (const e of clicks) devs.get(devOf.get(e.vid) ?? "")?.c.add(e.vid);
  for (const e of subs) devs.get(devOf.get(e.vid) ?? "")?.s.add(e.vid);
  const devices = [...devs.entries()].map(([label, x]) => ({ label, visitors: x.v, clickers: x.c.size, requests: x.s.size }));

  // Verhalten
  const scrollV = new Map<number, Set<string>>();
  for (const e of nwEv("scroll")) set(scrollV, num(e.label, "p"), e.vid);
  const scroll = [25, 50, 75, 100].map((p) => ({ label: `${p} %`, count: scrollV.get(p)?.size ?? 0 }));
  const firstMs = nwEv("first").map((e) => num(e.label, "ms")), firstBy = new Map<string, number>();
  for (const e of nwEv("first")) bump(firstBy, kv(e.label, "by"));
  const dwell = new Map<string, { vids: Set<string>; total: number }>();
  let tabsBack = 0;
  for (const e of nwEv("dwell")) {
    tabsBack += num(e.label, "tabs");
    for (const part of e.label.split("|").slice(1)) {
      const [k, v] = part.split("=");
      if (["last", "tabs"].includes(k)) continue;
      const x = dwell.get(k) ?? { vids: new Set<string>(), total: 0 }; x.vids.add(e.vid); x.total += Number(v) || 0; dwell.set(k, x);
    }
  }
  const sections = [...dwell.entries()].map(([label, x]) => ({ label, visitors: x.vids.size, avgSeconds: Math.round(x.total / Math.max(1, x.vids.size)) })).sort((a, b) => b.visitors - a.visitors);
  const lastSec = new Map<string, number>();
  for (const e of nwEv("dwell")) { const l = kv(e.label, "last"); if (l) bump(lastSec, l); }

  const pkgSeen = new Map<string, Set<string>>();
  for (const e of nwEv("pkgview")) set(pkgSeen, kv(e.label, "id"), e.vid);
  const pkgClickV = new Map<string, Set<string>>();
  for (const e of clicks) { const p = kv(e.label, "paket"); if (p && p !== "keins") set(pkgClickV, p, e.vid); }
  const packages = [...new Set([...pkgSeen.keys(), ...pkgClickV.keys()])].map((id) => ({ label: id, seen: pkgSeen.get(id)?.size ?? 0, clicked: pkgClickV.get(id)?.size ?? 0 })).sort((a, b) => b.seen - a.seen);

  const faqs = new Map<number, number>();
  for (const e of nwEv("faq")) if (num(e.label, "open") === 1) bump(faqs as unknown as Map<string, number>, String(num(e.label, "q")));
  const faq = top(faqs as unknown as Map<string, number>, 14).map((r) => ({ label: N.faq.items[Number(r.label) - 1]?.q ?? `Frage ${r.label}`, count: r.count }));
  const rage = new Map<string, number>();
  for (const e of nwEv("rage")) bump(rage, kv(e.label, "el") || "?");
  const menuOpen = named("menu_open").length, menuGo = new Map<string, number>();
  for (const e of named("menu_click")) bump(menuGo, kv(e.label, "ziel") || "?");
  const tabsPk = new Map<string, number>();
  for (const e of named("tab_wechsel")) bump(tabsPk, kv(e.label, "zielgruppe"));

  // Formular
  const flds = new Map<string, { n: number; ms: number[]; ch: number; len: number[] }>();
  for (const e of nwEv("fld")) { const f = kv(e.label, "f"); const x = flds.get(f) ?? { n: 0, ms: [], ch: 0, len: [] }; x.n++; x.ms.push(num(e.label, "ms")); x.ch += num(e.label, "ch"); x.len.push(num(e.label, "len")); flds.set(f, x); }
  const fields = [...flds.entries()].map(([label, x]) => ({ label, focus: x.n, avgSeconds: Math.round(avg(x.ms) / 100) / 10, changedPct: Math.round((x.ch / x.n) * 100), avgLen: avg(x.len) })).sort((a, b) => b.focus - a.focus);
  const ferr = new Map<string, number>();
  for (const e of nwEv("ferr")) bump(ferr, kv(e.label, "w") || "?");
  const aband = nwEv("fabandon");
  const abLast = new Map<string, number>();
  for (const e of aband) bump(abLast, kv(e.label, "last") || "keins");
  const leads = nwEv("lead");
  const form = {
    opened: vids(opens).size, abandoned: aband.length, abandonLast: top(abLast, 8), avgAbandonSeconds: avg(aband.map((e) => num(e.label, "sec"))), avgFilled: Math.round(avg(aband.map((e) => num(e.label, "filled")))),
    avgSubmitSeconds: avg(leads.map((e) => num(e.label, "sec"))), avgTries: Math.round((leads.reduce((a, e) => a + num(e.label, "tries"), 0) / Math.max(1, leads.length)) * 10) / 10,
    errors: top(ferr, 8), fields,
  };

  // Geschwindigkeit bei echten Besuchern
  const vit = (dev: (w: number) => boolean) => {
    const rows = nwEv("vitals").filter((e) => dev(num(e.label, "w")) && num(e.label, "lcp") > 0);
    return { n: rows.length, lcp: p75(rows.map((e) => num(e.label, "lcp"))), inp: p75(rows.map((e) => num(e.label, "inp")).filter((x) => x > 0)), cls: p75(rows.map((e) => num(e.label, "cls"))) / 1000, fcp: p75(rows.map((e) => num(e.label, "fcp")).filter((x) => x > 0)), ttfb: p75(rows.map((e) => num(e.label, "ttfb")).filter((x) => x > 0)) };
  };
  const vitals = { mobile: vit((w) => w < 700), desktop: vit((w) => w >= 700) };

  // Einwilligung und Wiederkehrer
  const cons = nwEv("consent");
  const consent = { yes: cons.filter((e) => kv(e.label, "v") === "yes").length, no: cons.filter((e) => kv(e.label, "v") === "no").length, avgSeconds: Math.round(avg(cons.map((e) => num(e.label, "ms"))) / 100) / 10 };
  const ctxRows = nwEv("ctx");
  const people = new Map<string, { n: number; d: number; gap: number; first: string }>();
  for (const e of ctxRows) people.set(kv(e.label, "x"), { n: num(e.label, "n"), d: num(e.label, "d"), gap: num(e.label, "gap"), first: [kv(e.label, "ft_src"), kv(e.label, "ft_med"), kv(e.label, "ft_camp"), kv(e.label, "ft_ref")].filter(Boolean).join(" / ") || "Direkt" });
  const returning = [...people.values()].filter((p) => p.n > 1);
  const firstTouch = new Map<string, { people: number; returning: number }>();
  for (const p of people.values()) { const x = firstTouch.get(p.first) ?? { people: 0, returning: 0 }; x.people++; if (p.n > 1) x.returning++; firstTouch.set(p.first, x); }
  const leadFirst = new Map<string, number>(), leadVisit = new Map<string, number>();
  for (const e of leads) { if (kv(e.label, "n")) { bump(leadFirst, [kv(e.label, "ft_src"), kv(e.label, "ft_med"), kv(e.label, "ft_camp"), kv(e.label, "ft_ref")].filter(Boolean).join(" / ") || "Direkt"); bump(leadVisit, `${Math.min(5, num(e.label, "n"))}${num(e.label, "n") >= 5 ? "+" : ""}. Besuch`); } }
  const visitorsCtx = {
    consented: people.size, returning: returning.length, avgVisits: Math.round((avg([...people.values()].map((p) => p.n * 10)) / 10) * 10) / 10,
    firstTouch: [...firstTouch.entries()].map(([label, x]) => ({ label, people: x.people, returning: x.returning })).sort((a, b) => b.people - a.people).slice(0, 12),
    leadsByFirstTouch: top(leadFirst, 10), leadsByVisit: top(leadVisit, 6),
  };
  const errors = new Map<string, number>();
  for (const e of nwEv("err")) bump(errors, kv(e.label, "m") || "?");

  return {
    funnel, stellen, paketClicks: top(paketClicks), zielgruppen: top(zg), paketAnfragen: top(paketSub), quelleAnfragen: top(quelle, 15), sources, devices,
    scroll, first: { avgMs: avg(firstMs), by: top(firstBy, 4) }, sections, lastSec: top(lastSec, 8), tabsBack, packages, faq, rage: top(rage, 8), menu: { opens: menuOpen, go: top(menuGo, 8) }, tabSwitch: top(tabsPk, 4),
    form, vitals, consent, visitorsCtx, errors: top(errors, 6), hasData: visitors.size > 0,
  };
}
