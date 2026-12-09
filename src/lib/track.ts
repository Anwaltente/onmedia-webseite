/** Sendet eine Messmeldung an /api/t. Läuft im Browser, nie blockierend, Fehler bleiben still. */
export function send(data: Record<string, unknown>): void {
  try {
    const body = JSON.stringify(data);
    if (navigator.sendBeacon?.("/api/t", new Blob([body], { type: "application/json" }))) return;
    fetch("/api/t", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch { /* Messung darf nie stören */ }
}

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16);

let pid = "";
/** Der Tracker meldet hier die Kennung des aktuellen Seitenaufrufs. */
export const setPid = (p: string) => { pid = p; flushK(); };
export const getPid = () => pid;

/** Benanntes Ereignis, z. B. evt("probeClick", { ort: "hero" }). Nutzt den vorhandenen Mechanismus, keine neuen Cookies. */
export function evt(name: string, data: Record<string, string | number | boolean | null> = {}): void {
  if (!pid) return;
  const label = [name, ...Object.entries(data).map(([k, v]) => `${k}=${String(v).slice(0, 30)}`)].join("|");
  send({ t: "ev", pid, k: "evt", path: location.pathname, label });
}

// ---------- Konfigurator Feinmessung ("kfg") ----------
// Eigener Ereignistyp, wird von der bisherigen Auswertung nicht gelesen. Kein Inhalt aus Eingabefeldern, nur Längen und Zeiten.
const kq: string[] = [];
const kctx: { cid: string; step: string; t0: number; n: number } = { cid: "", step: "", t0: 0, n: 0 };
export const kfgContext = (p: Partial<typeof kctx>) => Object.assign(kctx, p);
const kClean = (v: unknown, n: number) => String(v ?? "").replace(/[|=\n\r]/g, "/").slice(0, n);
const kSend = (label: string) => send({ t: "ev", pid, k: "kfg", path: location.pathname, label });
/** Meldet ein Detail aus dem Konfigurator. Wartet, bis die Seitenkennung da ist, damit am Anfang nichts verloren geht. */
export function kfg(name: string, data: Record<string, string | number | boolean | null | undefined> = {}): void {
  const label = [name, `cid=${kctx.cid}`, `n=${++kctx.n}`, `ms=${Math.round(performance.now() - kctx.t0)}`, `step=${kctx.step}`,
    ...Object.entries(data).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `${k}=${kClean(v, k === "sel" ? 330 : 120)}`)].join("|").slice(0, 690);
  if (pid) kSend(label); else if (kq.length < 200) kq.push(label);
}
const flushK = () => { while (kq.length && pid) kSend(kq.shift()!); };
