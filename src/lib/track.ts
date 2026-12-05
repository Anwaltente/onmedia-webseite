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
export const setPid = (p: string) => { pid = p; };
export const getPid = () => pid;

/** Benanntes Ereignis, z. B. evt("probeClick", { ort: "hero" }). Nutzt den vorhandenen Mechanismus, keine neuen Cookies. */
export function evt(name: string, data: Record<string, string | number | boolean | null> = {}): void {
  if (!pid) return;
  const label = [name, ...Object.entries(data).map(([k, v]) => `${k}=${String(v).slice(0, 30)}`)].join("|");
  send({ t: "ev", pid, k: "evt", path: location.pathname, label });
}
