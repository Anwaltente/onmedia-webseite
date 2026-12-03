/** Sendet eine Messmeldung an /api/t. Läuft im Browser, nie blockierend, Fehler bleiben still. */
export function send(data: Record<string, unknown>): void {
  try {
    const body = JSON.stringify(data);
    if (navigator.sendBeacon?.("/api/t", new Blob([body], { type: "application/json" }))) return;
    fetch("/api/t", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch { /* Messung darf nie stören */ }
}

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16);
