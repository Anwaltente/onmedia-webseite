/**
 * Einwilligung der neuen Startseite. Eine Wahl gilt für beides: Meta Pixel und genauere eigene Messung (wiederkehrende Besucher, Erstkontakt).
 * Gespeichert im lokalen Speicher, nicht als Cookie. Ohne "yes" gibt es keine Kennung, die über den Tag hinausgeht.
 */
export const CONSENT_KEY = "om-consent-v2";
const VX = "om-vx";
export type Choice = "yes" | "no" | null;

export function getConsent(): Choice {
  try { const v = localStorage.getItem(CONSENT_KEY); return v === "yes" || v === "no" ? v : null; } catch { return null; }
}

export function setConsent(v: "yes" | "no") {
  try { localStorage.setItem(CONSENT_KEY, v); if (v === "no") localStorage.removeItem(VX); } catch { /* ohne Speicher gilt die Wahl nur bis zum Neuladen */ }
  window.dispatchEvent(new Event("om-consent-change"));
}

const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");

export type VisitorCtx = { x: string; n: number; d: number; gap: number; ft: { src: string; med: string; camp: string; ref: string; land: string; fbc: number } };

/** Wiedererkennung und Erstkontakt, nur mit Zustimmung. n = Besuche (eine Sitzung = ein Besuch), d = Tage seit dem ersten Besuch, gap = Tage seit dem letzten. */
export function visitorCtx(): VisitorCtx | null {
  if (getConsent() !== "yes") return null;
  try {
    const now = Date.now();
    const q = new URLSearchParams(location.search);
    const saved = JSON.parse(sessionStorage.getItem("nw-utm") ?? "{}");
    let v = JSON.parse(localStorage.getItem(VX) ?? "null");
    if (!v) {
      let ref = "";
      try { const h = new URL(document.referrer).hostname.replace(/^www\./, ""); ref = h.endsWith("onmedia-edit.de") ? "" : h; } catch { /* kein Referrer */ }
      v = { x: rand(12), first: now, last: now, n: 0, ft: { src: (q.get("utm_source") || saved.utm_source || "").slice(0, 60), med: (q.get("utm_medium") || saved.utm_medium || "").slice(0, 60), camp: (q.get("utm_campaign") || saved.utm_campaign || "").slice(0, 60), ref: ref.slice(0, 60), land: location.pathname.slice(0, 60), fbc: q.has("fbclid") ? 1 : 0 } };
    }
    const gap = Math.floor((now - v.last) / 86400000);
    if (!sessionStorage.getItem("om-vs")) { v.n += 1; v.last = now; sessionStorage.setItem("om-vs", "1"); }
    localStorage.setItem(VX, JSON.stringify(v));
    return { x: v.x, n: v.n, d: Math.floor((now - v.first) / 86400000), gap, ft: v.ft };
  } catch { return null; }
}
