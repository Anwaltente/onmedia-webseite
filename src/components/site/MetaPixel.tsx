"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { getConsent, setConsent, type Choice } from "@/lib/consent";
import { nw } from "@/lib/nw-track";

/**
 * Einwilligung und Meta Pixel. Ohne gesetzte Pixel-ID (NEXT_PUBLIC_META_PIXEL_ID) passiert nichts: kein Banner, kein Skript.
 * "Zustimmen" erlaubt zwei Dinge: das Meta Pixel (setzt das Cookie _fbp) und die genauere eigene Messung (Wiedererkennung, Erstkontakt).
 * Ohne Zustimmung läuft nur die anonyme Messung ohne Cookies.
 */
const ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;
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
  const [choice, setChoice] = useState<Choice | undefined>(undefined);
  const shown = useRef(0);

  useEffect(() => {
    if (!ID) return;
    setChoice(getConsent());
    const reopen = () => setChoice(null);
    window.addEventListener("om-consent-open", reopen);
    return () => window.removeEventListener("om-consent-open", reopen);
  }, []);

  useEffect(() => { if (choice === null) shown.current = performance.now(); }, [choice]);

  useEffect(() => {
    if (!ID || choice !== "yes" || SKIP.test(path)) return;
    load(ID);
    window.fbq?.("track", "PageView");
  }, [choice, path]);

  if (!ID || choice !== null || SKIP.test(path)) return null;

  const set = (v: "yes" | "no") => {
    const had = window.fbq;
    nw("consent", { v, ms: Math.round(performance.now() - shown.current) });
    setConsent(v);
    if (v === "no" && had) { document.cookie = "_fbp=; Max-Age=0; path=/"; location.reload(); return; }
    setChoice(v);
  };

  return (
    <div className="consent" role="dialog" aria-label="Datenschutz Einstellungen">
      <p>Wir messen anonym und ohne Cookies. Mit deiner Zustimmung messen wir genauer (zum Beispiel, ob du wiederkommst) und nutzen das Meta Pixel für unsere Werbung. Dabei verbindet sich dein Browser mit Meta und ein Cookie wird gesetzt. Mehr in der <a href="/datenschutz#cookies">Datenschutzerklärung</a>.</p>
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
