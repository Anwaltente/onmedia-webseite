/**
 * Ändert einen Wert in der veröffentlichten Konfiguration (Texte, Preise, Einstellungen) ohne Admin Oberfläche.
 *   npm run live-config -- get site.hero.title
 *   npm run live-config -- set settings.minMonthly.value 98            (zeigt nur, was sich ändert)
 *   npm run live-config -- set settings.minMonthly.value 98 --apply    (sichert, veröffentlicht, legt eine Version an)
 * Pfade mit Punkten, Listenpositionen als Zahl (shortEffort.0.marginPct). Werte sind JSON ("Text" mit Anführungszeichen).
 * Zurücksetzen: im Admin unter Versionen, oder mit dem Backup unter dem Schlüssel backup:config:<Zeitpunkt>.
 */
import { loadProdEnv } from "./_env";
loadProdEnv();

import { getPublished, publish, validateConfig } from "../src/lib/config-store";
import { kv } from "../src/lib/store";

const [cmd, path, raw, flag] = process.argv.slice(2);
const keys = (path ?? "").split(".").filter(Boolean);
const walk = (o: any, ks: string[]) => ks.reduce((x, k) => x?.[k], o);

async function main() {
  if (!["get", "set"].includes(cmd) || !keys.length) { console.log("Aufruf: get <pfad> | set <pfad> '<json>' [--apply]"); process.exit(1); }
  const cfg: any = JSON.parse(JSON.stringify(await getPublished()));
  const before = walk(cfg, keys);
  if (cmd === "get") { console.log(JSON.stringify(before, null, 2)); return; }

  const value = JSON.parse(raw);
  const parent = walk(cfg, keys.slice(0, -1));
  if (parent === undefined || parent === null || typeof parent !== "object") throw new Error(`Pfad ${path} gibt es nicht.`);
  parent[keys[keys.length - 1]] = value;
  const ok = validateConfig(cfg);
  if ("error" in ok) throw new Error(`Konfiguration ungültig: ${ok.error}`);
  console.log(`vorher:  ${JSON.stringify(before)}\nnachher: ${JSON.stringify(value)}`);
  if (flag !== "--apply") { console.log("Nichts geändert. Mit --apply veröffentlichen."); return; }

  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  await kv().set(`backup:config:${stamp}`, await getPublished());
  const v = await publish(ok.config);
  console.log(`Veröffentlicht als Version ${v.version}. Backup: backup:config:${stamp}`);
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
