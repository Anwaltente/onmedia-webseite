/**
 * Besucherbericht als PDF, direkt aus der Datenbank.
 *   npm run report                 letzte 24 Stunden
 *   npm run report -- 72           letzte 72 Stunden
 *   npm run report -- 24 datei.pdf eigener Dateiname
 * Braucht DATABASE_URL (siehe README) und Google Chrome oder Chromium (oder CHROME_PATH).
 * Der Bericht enthält nur Zahlen, keine Deutung. Roboter (3 Klicks in einer Sekunde) sind herausgerechnet und separat genannt.
 */
import { loadProdEnv } from "./_env";
loadProdEnv();

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { botVisitors, buildStats, listCampaigns, store } from "../src/lib/analytics";
import { getPublished } from "../src/lib/config-store";

const hours = Math.max(1, Number(process.argv[2]) || 24);
const STEPS: Record<string, string> = { kinds: "1 Art der Videos", quantity: "2 Menge", effort: "3 Aufwand", addons: "4 Extras", publishing: "5 Veröffentlichung", consulting: "6 Beratung", onboarding: "7 Onboarding", delivery: "8 Lieferung", summary: "9 Zusammenfassung", art: "V2 1 Art und Menge", look: "V2 2 Material und Look", extras: "V2 3 Extras", result: "V2 4 Ergebnis" };
const SECS: Record<string, string> = { start: "Start", "fuer-wen": "Für wen", "so-laeuft-es": "So läuft es", leistungen: "Leistungen", referenzen: "Referenzen", probevideo: "Probevideo", preise: "Preise", zuverlaessigkeit: "Lieferzeit", kundenbereich: "Kundenbereich", faq: "FAQ", export: "Abschluss" };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmtDur = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} Min. ${n % 60} Sek.` : `${n} Sek.`);
const berlin = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", ...o });
const bars = (rows: [string, number][], max = Math.max(1, ...rows.map((r) => r[1]))) =>
  `<div class="bars">${rows.map(([l, n]) => `<div class="b"><span>${esc(l)}</span><i><u style="width:${Math.round((n / max) * 100)}%"></u></i><b>${n}</b></div>`).join("")}</div>`;
const table = (head: string[], rows: (string | number)[][]) =>
  `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${head.length}">Keine Daten</td></tr>`}</table>`;
const bucket = (vals: number[], edges: [string, number, number][]): [string, number][] => edges.map(([l, lo, hi]) => [l, vals.filter((v) => v >= lo && v <= hi).length]);

async function main() {
  const to = new Date();
  const since = new Date(to.getTime() - hours * 3600000).toISOString();
  const raw = await store().range(since);
  const bots = botVisitors(raw.evs);
  const pvs = raw.pvs.filter((p) => !bots.has(p.vid));
  const cfg = await getPublished();
  const labels: Record<string, string> = {};
  for (const x of [...cfg.videoTypes, ...cfg.publishing.platforms]) labels[x.id] = x.label;
  const s = buildStats(raw, await listCampaigns(), Math.max(1, Math.ceil(hours / 24)), labels);
  const t = s.totals;

  // Verlauf pro Stunde (Berlin), Verweildauer pro Besucher, Scrolltiefe der Startseite
  const hourKey = (iso: string) => berlin(iso, { day: "2-digit", month: "2-digit", hour: "2-digit" }).replace(",", "") + " Uhr";
  const perHour = new Map<string, Set<string>>();
  for (let i = Math.ceil(hours) - 1; i >= 0; i--) perHour.set(hourKey(new Date(to.getTime() - i * 3600000).toISOString()), new Set());
  for (const p of pvs) perHour.get(hourKey(p.at))?.add(p.vid);
  const durByVid = new Map<string, number>();
  for (const p of pvs) durByVid.set(p.vid, (durByVid.get(p.vid) ?? 0) + p.dur);
  const dwell = bucket([...durByVid.values()], [["0 Sek.", 0, 0], ["1 bis 2 Sek.", 1, 2], ["3 bis 14 Sek.", 3, 14], ["15 bis 59 Sek.", 15, 59], ["1 bis 3 Min.", 60, 179], ["über 3 Min.", 180, 1e9]]);
  const scroll = bucket(pvs.filter((p) => p.path === "/").map((p) => p.scroll), [["nicht gescrollt", 0, 0], ["1 bis 25 %", 1, 25], ["26 bis 50 %", 26, 50], ["51 bis 75 %", 51, 75], ["76 bis 100 %", 76, 100]]);

  const period = `${berlin(since, { dateStyle: "short", timeStyle: "short" })} bis ${berlin(to.toISOString(), { dateStyle: "short", timeStyle: "short" })} Uhr`;
  const tiles: [string, string | number, string][] = [
    ["Besucher", t.sessions, "pro Tag eine Sitzung je Gerät"], ["Davon aktiv", t.active, "mind. 3 Sek., Klick oder Scroll"], ["Seitenaufrufe", t.pageviews, ""],
    ["Ø Verweildauer", fmtDur(t.avgSeconds), "nur aktive Zeit"], ["Absprungrate", `${t.bounceRate} %`, "1 Aufruf, unter 15 Sek., kein Klick"],
    ["Konfigurator gestartet", t.confStarted, `abgeschickt: ${t.confSubmitted}`], ["Anfragen", t.requests, "Konfigurator oder individuell"], ["Roboter ausgeschlossen", t.bots, `${t.botPageviews} Aufrufe`],
  ];
  const html = `<!doctype html><meta charset="utf-8"><style>
  @page{size:A4;margin:14mm} body{font:12px/1.45 -apple-system,Helvetica,Arial,sans-serif;color:#1d1d1f} h1{font-size:22px;margin:0 0 2px} h2{font-size:15px;margin:20px 0 8px;border-bottom:1px solid #ccc;padding-bottom:3px} .sub{color:#666;margin:0 0 12px}
  .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.tile{border:1px solid #ddd;border-radius:6px;padding:8px}.tile small{display:block;color:#666}.tile strong{font-size:20px}.tile em{display:block;font-size:10px;color:#888;font-style:normal}
  table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #e5e5e5;vertical-align:top}th{background:#f4f4f4;font-size:11px}
  .bars .b{display:grid;grid-template-columns:150px 1fr 36px;gap:8px;align-items:center;margin:2px 0}.bars i{display:block;height:11px;background:#eee;border-radius:3px}.bars u{display:block;height:100%;background:#e8913a;border-radius:3px}.bars b{text-align:right}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:18px}.note{font-size:10.5px;color:#666} section{break-inside:avoid}
  </style>
  <h1>ON-Media Besucherbericht</h1><p class="sub">${esc(period)} · ${hours} Stunden · automatisch erzeugt, ohne Deutung</p>
  <div class="tiles">${tiles.map(([l, v, h]) => `<div class="tile"><small>${esc(l)}</small><strong>${esc(v)}</strong><em>${esc(h)}</em></div>`).join("")}</div>
  <p class="note">Roboter: Besucher mit 3 oder mehr Klicks in derselben Sekunde sind nicht mitgezählt. Nicht erkannte Roboter und Sofort-Abbrüche zählen als Besucher ohne Aktivität (Besucher minus „Davon aktiv“). Kleine Zahlen sind keine Beweise.</p>
  <section><h2>Quellen</h2>${table(["Quelle", "Besucher", "Aufrufe", "Ø Sek.", "Konfigurator", "Anfragen"], s.channels.map((c) => [c.label, c.sessions, c.pageviews, c.avgSeconds, c.confStarted, c.requests]))}</section>
  <section><h2>Besucher pro Stunde</h2>${bars([...perHour.entries()].map(([k, v]) => [k, v.size]))}</section>
  <div class="cols"><section><h2>Verweildauer pro Besucher</h2>${bars(dwell)}</section><section><h2>Scrolltiefe der Startseite (pro Aufruf)</h2>${bars(scroll)}</section></div>
  <section><h2>Seiten</h2>${table(["Seite", "Aufrufe", "Ø Sek.", "Ø Scroll %"], s.pages.map((p) => [p.path, p.views, p.avgSeconds, p.avgScroll]))}</section>
  <div class="cols"><section><h2>Gesehene Abschnitte der Startseite</h2>${bars(s.sections.map((x) => [SECS[x.label] ?? x.label, x.count] as [string, number]), Math.max(1, t.sessions))}</section>
  <section><h2>Klicks (alle, ab 1)</h2>${bars(s.clicks.map((x) => [x.label, x.count] as [string, number]))}</section></div>
  <section><h2>Benannte Ereignisse</h2>${table(["Ereignis", "Anzahl"], s.events.map((x) => [x.label, x.count]))}</section>
  <div class="cols"><section><h2>Geräte</h2>${bars(s.devices.map((x) => [x.label, x.count] as [string, number]))}</section><section><h2>Länder</h2>${bars(s.countries.map((x) => [x.label, x.count] as [string, number]))}</section></div>
  <section><h2>Konfigurator</h2><div class="cols"><div><p><b>Erreichte Schritte</b> (Sitzungen)</p>${bars(s.conf.steps.sort((a, b) => a.id.localeCompare(b.id)).map((x) => [STEPS[x.id] ?? x.id, x.count] as [string, number]).sort((a, b) => a[0].localeCompare(b[0])), Math.max(1, t.confStarted))}</div>
  <div><p><b>Gewählt</b></p>${bars([...s.conf.kinds, ...s.conf.effort, ...s.conf.options].map((x) => [x.label, x.count] as [string, number]))}<p class="note">Ø Preis in der Auswahl: ${s.conf.avgMonthly === null ? "–" : `${s.conf.avgMonthly} Euro pro Monat`}</p></div></div></section>
  <section><h2>Abrechnung: Monatsmenge und Nach Bedarf</h2>${table(["Modus", "Konfigurator gestartet", "Abgeschickt"], [["Monatsmenge", s.conf.billing.monat.started, s.conf.billing.monat.submitted], ["Nach Bedarf", s.conf.billing.bedarf.started, s.conf.billing.bedarf.submitted]])}
  <p class="note">Umschalter benutzt: ${s.conf.billing.toggles} Mal. Wechsel auf Nach Bedarf: ${s.conf.billing.switchers} Besucher, davon ohne Anfrage gegangen: ${s.conf.billing.leftAfterSwitch.left} von ${s.conf.billing.leftAfterSwitch.switched}. Geschätzte Menge bei Nach Bedarf: ${s.conf.billing.estimateAvg === null ? "–" : `Ø ${s.conf.billing.estimateAvg} Videos`}${s.conf.billing.estimates.some((x) => x.count) ? ` (${s.conf.billing.estimates.filter((x) => x.count).map((x) => `${x.label}: ${x.count}`).join(", ")})` : ""}.</p></section>
  <section><h2>Konfigurator-Sitzungen</h2>${table(["Start", "Quelle", "Dauer", "Schritte", "Preis", "Auswahl", "Abgeschickt"], s.conf.recent.map((c) => [berlin(c.at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), c.channel, fmtDur(c.seconds), c.steps.map((x) => STEPS[x] ?? x).join(" > "), c.monthly === null ? "–" : `${c.monthly} €`, c.summary.join("; "), c.submitted ? "ja" : "nein"]))}</section>`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bericht-"));
  const htmlFile = path.join(dir, "bericht.html");
  fs.writeFileSync(htmlFile, html);
  const out = path.resolve(process.argv[3] ?? `Berichte/Bericht-${berlin(to.toISOString(), { year: "numeric", month: "2-digit", day: "2-digit" }).split(".").reverse().join("-")}-${hours}h.pdf`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "google-chrome", "chromium", "chromium-browser"].find((c) => c && (c.includes("/") ? fs.existsSync(c) : true))!;
  execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${out}`, `file://${htmlFile}`], { stdio: "ignore" });
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(out);
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
