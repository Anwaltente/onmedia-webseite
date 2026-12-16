import { getPid, send } from "./track";

/**
 * Feinmessung der neuen Startseite. Ereignisse werden gesammelt und gebündelt gesendet (alle 6 Sekunden, bei 12 Stück und beim Verlassen).
 * Eigener Typ "nw", von der bisherigen Auswertung nicht gelesen. Nie Inhalte aus Eingabefeldern, nur Längen, Zeiten und Namen der Felder.
 */
const q: string[] = [];
let timer: ReturnType<typeof setTimeout> | 0 = 0;
const clean = (v: unknown) => String(v ?? "").replace(/[|=\n\r]/g, "/").slice(0, 40);

export function nw(name: string, data: Record<string, string | number | boolean | null | undefined> = {}) {
  q.push([name, ...Object.entries(data).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${clean(v)}`)].join("|").slice(0, 380));
  if (q.length > 80) q.splice(0, q.length - 80);
  if (q.length >= 12) flushNw(); else if (!timer) timer = setTimeout(flushNw, 6000);
}

export function flushNw() {
  if (timer) clearTimeout(timer);
  timer = 0;
  const pid = getPid();
  if (!pid) { timer = setTimeout(flushNw, 3000); return; }
  while (q.length) {
    const items: string[] = [];
    let len = 0;
    while (q.length && len + q[0].length < 5500 && items.length < 25) { len += q[0].length + 4; items.push(q.shift()!); }
    send({ t: "batch", pid, k: "nw", path: location.pathname, items });
  }
}
