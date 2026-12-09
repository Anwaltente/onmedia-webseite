"use client";
import { useEffect, useRef } from "react";
import { kfg, kfgContext } from "@/lib/track";
import type { SelV3 } from "@/lib/pricing-v3";
import type { PublicQuote } from "@/lib/types";

const SLIDERS = new Set(["qtyShort", "qtyLong", "longMinutes"]);
const val = (v: unknown) => (Array.isArray(v) ? v.join("+") : String(v));
/** Kurzform der Auswahl für die Ereignisse, nur Werte aus dem Konfigurator. */
export const compactSel = (s: SelV3) => Object.entries(s).map(([k, v]) => `${k}:${val(v)}`).join(",");
const lbl = (el: Element | null) => {
  const b = el?.closest("button,a,label,input,select,textarea,[role=radio],[role=switch],[role=button]") ?? el;
  if (!b) return { text: "", tag: "" };
  const t = ((b as HTMLElement).innerText || b.getAttribute("aria-label") || (b as HTMLInputElement).id || "").replace(/\s+/g, " ").trim().slice(0, 50);
  return { text: t, tag: b.tagName.toLowerCase() + (b.getAttribute("role") ? `/${b.getAttribute("role")}` : "") };
};

/**
 * Misst jeden Schritt im Konfigurator: Zeit je Schritt (sichtbar und aktiv), jede Änderung mit Vorher, Nachher und Preis,
 * Rückgängig, Klicks, Zögern, Formularfelder (nur Längen, nie Inhalte), Inaktivität, Ausstieg, Fehler.
 */
export function useKfg(o: { cid: string; sel: SelV3; step: string; idx: number; quote: PublicQuote | null; loading: boolean; canNext: boolean }) {
  const { cid, sel, step, idx, quote, loading, canNext } = o;
  const live = useRef(o);
  live.current = o;
  const stepRef = useRef({ step: "", idx: -1, enter: 0, visible: 0, active: 0, clicks: 0, changes: 0, scroll: 0, blocked: 0, firstAct: -1, hovers: 0 });
  const visits = useRef<Record<string, number>>({});
  const order = useRef<string[]>([]);
  const prevSel = useRef<SelV3 | null>(null);
  const hist = useRef<Record<string, string[]>>({});
  const cnt = useRef<Record<string, number>>({});
  const slide = useRef<Record<string, { from: string; to: string; ticks: number; t0: number; timer?: ReturnType<typeof setTimeout> }>>({});
  const cause = useRef<{ fields: string[]; at: number; before: number | null } | null>(null);
  const lastAct = useRef(0);
  const totals = useRef({ active: 0, visible: 0, changes: 0, clicks: 0 });
  const hidden = useRef<number | null>(null);
  const idle = useRef<number | null>(null);

  // Start: Kontext, Eröffnung, Fehler- und Ausstiegsüberwachung
  useEffect(() => {
    kfgContext({ cid, step: "", t0: performance.now(), n: 0 });
    const nav = navigator as Navigator & { connection?: { effectiveType?: string } };
    const qs = new URLSearchParams(location.search);
    kfg("open", {
      w: innerWidth, h: innerHeight, dpr: window.devicePixelRatio, lang: navigator.language, conn: nav.connection?.effectiveType,
      dark: matchMedia("(prefers-color-scheme: dark)").matches, reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
      ref: document.referrer ? new URL(document.referrer).hostname : "", camp: qs.get("c") ?? qs.get("utm_campaign") ?? "", qs: location.search.slice(1, 100),
      sel: compactSel(live.current.sel),
    });
    const err = (e: ErrorEvent) => kfg("js_error", { msg: e.message, file: (e.filename || "").split("/").pop(), line: e.lineno });
    const rej = (e: PromiseRejectionEvent) => kfg("js_rejection", { msg: String((e.reason as Error)?.message ?? e.reason) });
    addEventListener("error", err); addEventListener("unhandledrejection", rej);
    return () => { removeEventListener("error", err); removeEventListener("unhandledrejection", rej); };
  }, [cid]);

  const leaveStep = (why: string) => {
    const s = stepRef.current;
    if (!s.step) return;
    kfg("step_leave", { name: s.step, idx: s.idx + 1, why, wall_ms: Math.round(performance.now() - s.enter), visible_ms: Math.round(s.visible), active_ms: Math.round(s.active), clicks: s.clicks, changes: s.changes, hovers: s.hovers, scroll_pct: s.scroll, first_act_ms: s.firstAct, next_blocked_ms: Math.round(s.blocked), price: live.current.quote?.monthly ?? "", pv: live.current.quote?.perShort ?? live.current.quote?.perVideo ?? "" });
  };

  // Schrittwechsel
  useEffect(() => {
    const s = stepRef.current;
    const from = s.step;
    if (from) leaveStep("weiter");
    visits.current[step] = (visits.current[step] ?? 0) + 1;
    order.current.push(step);
    kfgContext({ step });
    stepRef.current = { step, idx, enter: performance.now(), visible: 0, active: 0, clicks: 0, changes: 0, scroll: 0, blocked: 0, firstAct: -1, hovers: 0 };
    kfg("step_enter", { name: step, idx: idx + 1, from, dir: from ? (idx > (s.idx) ? "vor" : "zurueck") : "start", visit: visits.current[step], path: order.current.join(">"), sel: compactSel(live.current.sel), price: live.current.quote?.monthly ?? "", pv: live.current.quote?.perShort ?? live.current.quote?.perVideo ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Änderungen an der Auswahl: jede einzeln, Schieber gebündelt
  useEffect(() => {
    const prev = prevSel.current;
    prevSel.current = sel;
    if (!prev) return;
    const emit = (field: string, from: string, to: string, extra: Record<string, string | number> = {}) => {
      const h = (hist.current[field] ??= [from]);
      h.push(to);
      cnt.current[field] = (cnt.current[field] ?? 0) + 1;
      const falsy = to === "false" || to === "none" || to === "0" || to === "";
      const q = live.current.quote;
      stepRef.current.changes++; totals.current.changes++;
      cause.current = { fields: [...(cause.current && performance.now() - cause.current.at < 1500 ? cause.current.fields : []), field], at: performance.now(), before: q?.monthly ?? null };
      kfg("change", { field, from, to, aktion: falsy && from !== to ? "ab" : "an", rueck: h.length > 2 && h[h.length - 3] === to ? 1 : 0, nr: cnt.current[field], price: q?.monthly ?? "", pv: q?.perShort ?? q?.perVideo ?? "", sel: compactSel(sel), ...extra });
    };
    for (const k of Object.keys(sel) as (keyof SelV3)[]) {
      const a = val(prev[k]), b = val(sel[k]);
      if (a === b) continue;
      if (k === "platforms") {
        const pa = new Set(prev.platforms), pb = new Set(sel.platforms);
        for (const x of pb) if (!pa.has(x)) emit(`platform:${x}`, "false", "true");
        for (const x of pa) if (!pb.has(x)) emit(`platform:${x}`, "true", "false");
      } else if (SLIDERS.has(k)) {
        const sl = (slide.current[k] ??= { from: a, to: b, ticks: 0, t0: performance.now() });
        if (sl.ticks === 0) { sl.from = a; sl.t0 = performance.now(); }
        sl.ticks++; sl.to = b;
        clearTimeout(sl.timer);
        sl.timer = setTimeout(() => { const d = { ...sl }; sl.ticks = 0; emit(k, d.from, d.to, { ticks: d.ticks, dauer_ms: Math.round(performance.now() - d.t0 - 700) }); }, 700);
      } else emit(k, a, b);
    }
  }, [sel]);

  // Preisantwort: wie lange gedauert, was der Preis nach der Änderung ist
  useEffect(() => {
    if (!quote) return;
    const c = cause.current;
    if (!c) { kfg("price_first", { price: quote.monthly ?? "", pv: quote.perShort ?? quote.perVideo ?? "", empty: quote.empty ? 1 : 0 }); return; }
    cause.current = null;
    kfg("price_update", { ausloeser: c.fields.join("+"), lat_ms: Math.round(performance.now() - c.at), vorher: c.before ?? "", price: quote.monthly ?? "", diff: quote.monthly !== null && c.before !== null ? quote.monthly - c.before : "", pv: quote.perShort ?? quote.perVideo ?? "", pl: quote.perLong ?? "", videos: quote.videos, rabatt: quote.volumeDiscountPct, leer: quote.empty ? 1 : 0 });
  }, [quote]);

  // Zeit: sichtbar und aktiv, Weiter gesperrt
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const s = stepRef.current;
      s.visible += 1000; totals.current.visible += 1000;
      if (performance.now() - lastAct.current < 10000) { s.active += 1000; totals.current.active += 1000; }
      if (!live.current.canNext) s.blocked += 1000;
      if (performance.now() - lastAct.current > 30000 && idle.current === null && lastAct.current > 0) { idle.current = lastAct.current; kfg("idle_start", { seit_s: 30 }); }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Eingaben und Verhalten
  useEffect(() => {
    const act = () => {
      const now = performance.now();
      if (idle.current !== null) { kfg("idle_end", { dauer_s: Math.round((now - idle.current) / 1000) }); idle.current = null; }
      lastAct.current = now;
      const s = stepRef.current;
      if (s.firstAct < 0) s.firstAct = Math.round(now - s.enter);
    };
    const recent: { k: string; t: number }[] = [];
    const click = (e: MouseEvent) => {
      act();
      const el = e.target as Element | null;
      const { text, tag } = lbl(el);
      const b = el?.closest("button,[role=radio],[role=switch],input,label") as HTMLElement | null;
      const key = `${tag}:${text}`;
      const now = performance.now();
      recent.push({ k: key, t: now });
      while (recent.length && now - recent[0].t > 2000) recent.shift();
      const same = recent.filter((r) => r.k === key).length;
      stepRef.current.clicks++; totals.current.clicks++;
      kfg("click", { text, tag, on: b?.getAttribute("aria-checked") ?? "", dis: b && (b as HTMLButtonElement).disabled ? 1 : b?.getAttribute("aria-disabled") ? 1 : 0, x: Math.round((e.clientX / innerWidth) * 100), y: Math.round((e.clientY / innerHeight) * 100), pt: (e as PointerEvent).pointerType ?? "" });
      if (same >= 3) kfg("rage_click", { text, tag, anzahl: same });
    };
    const key = (e: KeyboardEvent) => { act(); if (["Tab", "Enter", "Escape"].includes(e.key)) kfg("key", { key: e.key, ziel: lbl(e.target as Element).tag }); };
    const focusAt = new Map<Element, { t: number; len: number }>();
    const fin = (e: FocusEvent) => { const el = e.target as HTMLInputElement; if (!el?.matches?.("input,textarea,select")) return; act(); focusAt.set(el, { t: performance.now(), len: (el.value ?? "").length }); kfg("field_focus", { field: el.id || el.name || el.type, typ: el.type, laenge: (el.value ?? "").length }); };
    const fout = (e: FocusEvent) => { const el = e.target as HTMLInputElement; const f = focusAt.get(el); if (!f) return; focusAt.delete(el); kfg("field_blur", { field: el.id || el.name || el.type, laenge: (el.value ?? "").length, dauer_ms: Math.round(performance.now() - f.t), geaendert: (el.value ?? "").length !== f.len ? 1 : 0, gueltig: el.checkValidity ? (el.checkValidity() ? 1 : 0) : "" }); };
    const invalid = (e: Event) => { const el = e.target as HTMLInputElement; kfg("field_invalid", { field: el.id || el.name || el.type, grund: el.validationMessage?.slice(0, 60) }); };
    let hoverEl: Element | null = null, hoverT = 0;
    const over = (e: MouseEvent) => { const el = (e.target as Element | null)?.closest?.(".sw-row,.chip,button"); if (el === hoverEl) return; endHover(); hoverEl = el ?? null; hoverT = performance.now(); };
    const endHover = () => { if (hoverEl && performance.now() - hoverT > 1200 && stepRef.current.hovers < 30) { stepRef.current.hovers++; kfg("hover", { text: lbl(hoverEl).text, dauer_ms: Math.round(performance.now() - hoverT) }); } hoverEl = null; };
    const scroll = () => { act(); const h = document.documentElement; const p = Math.round(((scrollY + innerHeight) / Math.max(h.scrollHeight, 1)) * 100); if (p > stepRef.current.scroll) stepRef.current.scroll = Math.min(100, p); };
    const vis = () => {
      if (document.visibilityState === "hidden") { hidden.current = performance.now(); kfg("tab_hidden", { sichtbar_ms: Math.round(totals.current.visible) }); exit("versteckt"); }
      else if (hidden.current !== null) { kfg("tab_visible", { weg_ms: Math.round(performance.now() - hidden.current) }); hidden.current = null; }
    };
    let exited = false;
    const exit = (why: string) => {
      const l = live.current;
      kfg("exit", { why, gesamt_ms: Math.round(performance.now()), sichtbar_ms: Math.round(totals.current.visible), aktiv_ms: Math.round(totals.current.active), schritte: order.current.join(">"), aenderungen: totals.current.changes, klicks: totals.current.clicks, price: l.quote?.monthly ?? "", pv: l.quote?.perShort ?? l.quote?.perVideo ?? "", sel: compactSel(l.sel) });
      if (why === "pagehide") exited = true;
    };
    const hide = () => { if (!exited) { leaveStep("ausstieg"); exit("pagehide"); } };
    document.addEventListener("click", click, true); document.addEventListener("keydown", key, true);
    document.addEventListener("focusin", fin); document.addEventListener("focusout", fout); document.addEventListener("invalid", invalid, true);
    document.addEventListener("mouseover", over); document.addEventListener("mouseout", endHover);
    addEventListener("scroll", scroll, { passive: true }); addEventListener("touchstart", act, { passive: true }); addEventListener("pointermove", () => { if (idle.current !== null) act(); }, { passive: true });
    document.addEventListener("visibilitychange", vis); addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("click", click, true); document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusin", fin); document.removeEventListener("focusout", fout); document.removeEventListener("invalid", invalid, true);
      document.removeEventListener("mouseover", over); document.removeEventListener("mouseout", endHover);
      removeEventListener("scroll", scroll); removeEventListener("touchstart", act);
      document.removeEventListener("visibilitychange", vis); removeEventListener("pagehide", hide);
    };
  }, []);

  // Preisabfrage dauert oder schlägt fehl
  useEffect(() => {
    if (!loading) return;
    const t0 = performance.now();
    const id = setTimeout(() => kfg("price_slow", { ms: 1500 }), 1500);
    return () => { clearTimeout(id); const d = performance.now() - t0; if (d > 1500) kfg("price_loaded_late", { ms: Math.round(d) }); };
  }, [loading]);
}
