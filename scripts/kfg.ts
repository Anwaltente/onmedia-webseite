/**
 * Auswertung der Konfigurator Feinmessung (Ereignistyp "kfg").
 *   npm run kfg            (letzte 24 Stunden)
 *   npm run kfg -- 72      (72 Stunden)
 *   npm run kfg -- 24 raw  (zusätzlich alle Rohzeilen als CSV nach Berichte/kfg-roh.csv)
 * Braucht .env.production.local. Nennt nur Zahlen, die Deutung kommt danach.
 */
import { loadProdEnv } from "./_env";
loadProdEnv();
import { writeFileSync, mkdirSync } from "node:fs";
import { store } from "../src/lib/analytics";

const hours = Number(process.argv[2]) || 24;
const parse = (label: string) => { const [name, ...kv] = label.split("|"); const o: Record<string, string> = {}; for (const p of kv) { const i = p.indexOf("="); if (i > 0) o[p.slice(0, i)] = p.slice(i + 1); } return { name, o }; };
const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const inc = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const show = (title: string, m: Map<string, number>, n = 15) => { console.log(`\n${title}`); for (const [k, v] of [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)) console.log(`  ${String(v).padStart(5)}  ${k}`); };

(async () => {
  const rows = await store().range(new Date(Date.now() - hours * 3600e3).toISOString());
  const ev = rows.evs.filter((e) => e.type === "kfg").map((e) => ({ at: e.at, ...parse(e.label) }));
  const cids = new Set(ev.map((e) => e.o.cid));
  console.log(`Konfigurator Feinmessung, letzte ${hours} Stunden: ${ev.length} Ereignisse, ${cids.size} Konfigurator-Sitzungen`);
  const leave = new Map<string, { vis: number[]; act: number[]; clicks: number[]; changes: number[]; blocked: number[]; n: number }>();
  const changes = new Map<string, number>(), reverts = new Map<string, number>(), offs = new Map<string, number>(), exits = new Map<string, number>(), rage = new Map<string, number>(), clicks = new Map<string, number>(), errors = new Map<string, number>(), fields = new Map<string, number>(), back = new Map<string, number>();
  for (const { name, o } of ev) {
    if (name === "step_leave") { const l = leave.get(o.name) ?? { vis: [], act: [], clicks: [], changes: [], blocked: [], n: 0 }; l.n++; l.vis.push(+o.visible_ms); l.act.push(+o.active_ms); l.clicks.push(+o.clicks); l.changes.push(+o.changes); l.blocked.push(+o.next_blocked_ms); leave.set(o.name, l); }
    else if (name === "change") { inc(changes, o.field); if (o.rueck === "1") inc(reverts, o.field); if (o.aktion === "ab") inc(offs, o.field); }
    else if (name === "exit" && o.why === "pagehide") inc(exits, `${o.step} (Schritte: ${o.schritte})`);
    else if (name === "rage_click") inc(rage, `${o.step}: ${o.text}`);
    else if (name === "click" && o.dis !== "1") inc(clicks, `${o.step}: ${o.text}`);
    else if (name === "step_enter" && o.dir === "zurueck") inc(back, `${o.from} → ${o.name}`);
    else if (/error|rejection|fail/.test(name)) inc(errors, `${name} ${o.msg ?? o.fehler ?? o.status ?? ""}`);
    else if (name === "field_blur") inc(fields, `${o.field}: Ø ${o.dauer_ms} ms, geändert ${o.geaendert}, gültig ${o.gueltig}`);
  }
  console.log("\nZeit je Schritt (Sekunden, Mittel / Median sichtbar, aktiv, Weiter gesperrt)");
  for (const [k, l] of leave) console.log(`  ${k.padEnd(9)} n=${String(l.n).padStart(3)}  sichtbar ${Math.round(avg(l.vis) / 1000)}/${Math.round(med(l.vis) / 1000)}  aktiv ${Math.round(avg(l.act) / 1000)}/${Math.round(med(l.act) / 1000)}  Klicks Ø ${(avg(l.clicks.map((x) => x * 10)) / 10).toFixed(1)}  Änderungen Ø ${(avg(l.changes.map((x) => x * 10)) / 10).toFixed(1)}  gesperrt Ø ${Math.round(avg(l.blocked) / 1000)}`);
  show("Änderungen je Feld", changes); show("Davon rückgängig (zurück auf frühere Auswahl)", reverts); show("Davon abgewählt", offs);
  show("Zurück gegangen", back); show("Ausstieg (letzter Schritt)", exits); show("Rage Clicks (3 Klicks in 2 s)", rage); show("Meistgeklickt", clicks, 20); show("Formularfelder", fields); show("Fehler", errors);
  if (process.argv.includes("raw")) {
    mkdir();
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    writeFileSync("Berichte/kfg-roh.csv", ["zeit;cid;n;ms;schritt;ereignis;daten", ...ev.map((e) => [e.at, e.o.cid, e.o.n, e.o.ms, e.o.step, e.name, esc(Object.entries(e.o).filter(([k]) => !["cid", "n", "ms", "step"].includes(k)).map(([k, v]) => `${k}=${v}`).join(" | "))].join(";"))].join("\n"));
    console.log("\nRohdaten: Berichte/kfg-roh.csv");
  }
  function mkdir() { mkdirSync("Berichte", { recursive: true }); }
})();
