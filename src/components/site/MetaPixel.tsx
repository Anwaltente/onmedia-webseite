"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Meta Pixel, nur mit Einwilligung. Ohne gesetzte Pixel-ID (NEXT_PUBLIC_META_PIXEL_ID) passiert nichts: kein Banner, kein Skript.
 * Die Wahl liegt im lokalen Speicher (om-consent-meta). Erst "yes" lädt das Skript von Meta und setzt damit das Cookie _fbp.
 */
const ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const KEY = "om-consent-meta";
const SKIP = /^\/(admin|cutter|kunde|zugang)(\/|$)/;

type Fbq = { (...a: unknown[]): void; callMethod?: (...a: unknown[]) => void; queue: unknown[]; loaded: boolean; version: string; push: Fbq };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

function load(id: string) {
  if (window.fbq) return;
  const n = function (...a: unknown[]) { n.callMethod ? n.callMethod(...a) : n.queue.push(a); } as Fbq;
  n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
  window.fbq = window._fbq = n;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  n("init", id);
}

/** Meldet eine Anfrage an Meta, falls der Besucher zugestimmt hat. */
export const pixelLead = () => { try { window.fbq?.("track", "Lead"); } catch { /* ignorieren */ } };

export default function MetaPixel() {
  const path = usePathname();
  const [choice, setChoice] = useState<"yes" | "no" | null | undefined>(undefined);

  useEffect(() => {
    if (!ID) return;
    const read = () => { try { const v = localStorage.getItem(KEY); setChoice(v === "yes" || v === "no" ? v : null); } catch { setChoice(null); } };
    read();
    window.addEventListener("om-consent-open", () => setChoice(null));
  }, []);

  useEffect(() => {
    if (!ID || choice !== "yes" || SKIP.test(path)) return;
    load(ID);
    window.fbq?.("track", "PageView");
  }, [choice, path]);

  if (!ID || choice !== null || SKIP.test(path)) return null;

  const set = (v: "yes" | "no") => {
    try { localStorage.setItem(KEY, v); } catch { /* ohne Speicher gilt die Wahl nur bis zum Neuladen */ }
    if (v === "no" && window.fbq) { document.cookie = "_fbp=; Max-Age=0; path=/"; location.reload(); return; }
    setChoice(v);
  };

  return (
    <div className="consent" role="dialog" aria-label="Cookie Einstellungen">
      <p>Wir messen mit dem Meta Pixel, ob unsere Werbung auf Instagram und Facebook Besucher auf diese Seite bringt. Dabei verbindet sich dein Browser mit Meta und es wird ein Cookie gesetzt. Das passiert nur, wenn du zustimmst. Mehr in der <a href="/datenschutz#cookies">Datenschutzerklärung</a>.</p>
      <div>
        <button type="button" className="btn small ghost" onClick={() => set("no")}>Ablehnen</button>
        <button type="button" className="btn small ghost" onClick={() => set("yes")}>Zustimmen</button>
      </div>
    </div>
  );
}

/** Button für die Datenschutz-Seite: Wahl ändern oder widerrufen. */
export function ConsentReopen() {
  if (!ID) return null;
  return <p><button type="button" className="btn small ghost" onClick={() => window.dispatchEvent(new Event("om-consent-open"))}>Cookie Einstellung ändern</button></p>;
}
