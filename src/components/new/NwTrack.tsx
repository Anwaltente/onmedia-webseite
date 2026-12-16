"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { nw, flushNw } from "@/lib/nw-track";
import { visitorCtx } from "@/lib/consent";

const SKIP = /^\/(admin|cutter|kunde|zugang)(\/|$)/;

/** Verhalten auf der Startseite: Scrolltiefe, Zeit je Abschnitt, FAQ, Paketkarten, Wiederholungsklicks, Web Vitals, Fehler. Ohne Zustimmung anonym, mit Zustimmung kommt der Besucherkontext dazu. */
export default function NwTrack() {
  const path = usePathname();
  useEffect(() => {
    if (SKIP.test(path) || navigator.doNotTrack === "1") return;
    const t0 = performance.now();
    const cleanups: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { window.addEventListener(t, f, o); cleanups.push(() => window.removeEventListener(t, f, o)); };

    // Besucherkontext (nur mit Zustimmung), einmal je Seitenaufruf
    let ctxSent = false;
    const sendCtx = () => {
      if (ctxSent) return;
      const c = visitorCtx();
      if (!c) return;
      ctxSent = true;
      nw("ctx", { x: c.x, n: c.n, d: c.d, gap: c.gap, ft_src: c.ft.src, ft_med: c.ft.med, ft_camp: c.ft.camp, ft_ref: c.ft.ref, land: c.ft.land, fbc: c.ft.fbc });
    };
    sendCtx();
    on("om-consent-change" as never, sendCtx as never);

    // Erste Handlung und Scrolltiefe
    let first = false;
    const firstAct = (by: string) => { if (!first) { first = true; nw("first", { ms: Math.round(performance.now() - t0), by }); } };
    const marks = new Set<number>();
    let raf = 0;
    const onScroll = () => {
      firstAct("scroll");
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const h = document.documentElement.scrollHeight - innerHeight;
        if (h <= 0) return;
        const p = (scrollY / h) * 100;
        for (const m of [25, 50, 75, 100]) if (p >= m - 1 && !marks.has(m)) { marks.add(m); nw("scroll", { p: m, ms: Math.round(performance.now() - t0) }); }
      });
    };
    on("scroll", onScroll, { passive: true });
    on("pointerdown", () => firstAct("tippen"), { passive: true });
    on("keydown", () => firstAct("taste"));

    // Zeit je Abschnitt (sichtbar und Tab aktiv)
    const onSince = new Map<string, number>();
    const total = new Map<string, number>();
    let lastId = "", tabs = 0, reported = false;
    const add = (id: string, since: number, now: number) => { if (since >= 0) total.set(id, (total.get(id) ?? 0) + now - since); };
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      const id = en.target.id, now = performance.now();
      const big = en.intersectionRect.height >= innerHeight * 0.4;
      const vis = en.isIntersecting && (en.intersectionRatio >= 0.4 || big);
      if (vis && !onSince.has(id)) { onSince.set(id, document.hidden ? -1 : now); lastId = id; }
      else if (!vis && onSince.has(id)) { add(id, onSince.get(id)!, now); onSince.delete(id); }
    }), { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    document.querySelectorAll("main section[id]").forEach((el) => io.observe(el));
    cleanups.push(() => io.disconnect());

    // Paketkarten gesehen
    const seenPk = new Set<string>();
    const pio = new IntersectionObserver((es) => es.forEach((en) => {
      const id = (en.target as HTMLElement).dataset.pkg ?? "";
      if (en.isIntersecting && en.intersectionRatio >= 0.6 && id && !seenPk.has(id)) { seenPk.add(id); nw("pkgview", { id }); }
    }), { threshold: [0.6] });
    const watchPk = () => document.querySelectorAll("[data-pkg]").forEach((el) => pio.observe(el));
    watchPk();
    const mo = new MutationObserver(watchPk);
    const pk = document.getElementById("pakete");
    if (pk) mo.observe(pk, { childList: true, subtree: true });
    cleanups.push(() => { pio.disconnect(); mo.disconnect(); });

    // FAQ geöffnet oder geschlossen
    const onToggle = (e: Event) => {
      const d = e.target as HTMLElement;
      if (!d.matches?.(".faq-rail details")) return;
      const i = [...document.querySelectorAll(".faq-rail details")].indexOf(d);
      nw("faq", { q: i + 1, open: (d as HTMLDetailsElement).open ? 1 : 0 });
    };
    document.addEventListener("toggle", onToggle, true);
    cleanups.push(() => document.removeEventListener("toggle", onToggle, true));

    // Wiederholte Klicks auf dieselbe Stelle (Frust oder kaputter Button)
    let hits: { t: number; x: number; y: number }[] = [];
    on("click", (e) => {
      const now = performance.now();
      hits = hits.filter((h) => now - h.t < 700 && Math.abs(h.x - e.clientX) < 40 && Math.abs(h.y - e.clientY) < 40);
      hits.push({ t: now, x: e.clientX, y: e.clientY });
      if (hits.length === 3) {
        const el = (e.target as HTMLElement | null)?.closest?.("a,button,summary,input,select,label") as HTMLElement | null;
        nw("rage", { el: (el?.getAttribute("aria-label") || el?.textContent || (e.target as HTMLElement)?.tagName || "").replace(/\s+/g, " ").trim().slice(0, 30) });
      }
    }, { passive: true });

    // Fehler
    let errs = 0;
    on("error", (e) => { if (errs++ < 3) nw("err", { m: String(e.message).slice(0, 60), l: e.lineno }); });

    // Web Vitals
    let lcp = 0, cls = 0, inp = 0, fcp = 0;
    const obs = (type: string, cb: (es: PerformanceEntryList) => void, extra: object = {}) => {
      try { const o = new PerformanceObserver((l) => cb(l.getEntries())); o.observe({ type, buffered: true, ...extra } as PerformanceObserverInit); cleanups.push(() => o.disconnect()); } catch { /* Browser kennt den Typ nicht */ }
    };
    obs("largest-contentful-paint", (es) => { lcp = es[es.length - 1].startTime; });
    obs("layout-shift", (es) => es.forEach((e: any) => { if (!e.hadRecentInput) cls += e.value; }));
    obs("event", (es) => es.forEach((e: any) => { if (e.interactionId) inp = Math.max(inp, e.duration); }), { durationThreshold: 40 });
    obs("paint", (es) => es.forEach((e) => { if (e.name === "first-contentful-paint") fcp = e.startTime; }));

    const report = () => {
      const now = performance.now();
      for (const [id, s] of onSince) { add(id, s, now); onSince.set(id, document.hidden ? -1 : now); }
      const dw: Record<string, number> = {};
      [...total.entries()].filter(([, ms]) => ms >= 1000).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([id, ms]) => { dw[id] = Math.round(ms / 1000); });
      total.clear();
      if (Object.keys(dw).length || lastId) nw("dwell", { last: lastId, tabs, ...dw });
      if (!reported) {
        reported = true;
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        const c = (navigator as any).connection;
        nw("vitals", { lcp: Math.round(lcp), cls: Math.round(cls * 1000), inp: Math.round(inp), fcp: Math.round(fcp), ttfb: Math.round(nav?.responseStart ?? 0), conn: c?.effectiveType, dpr: window.devicePixelRatio, w: innerWidth });
      }
      flushNw();
    };
    const onVis = () => {
      if (document.hidden) { tabs += 0; report(); for (const id of onSince.keys()) { const s = onSince.get(id)!; if (s >= 0) onSince.set(id, -1); } }
      else { tabs++; const now = performance.now(); for (const id of onSince.keys()) onSince.set(id, now); }
    };
    document.addEventListener("visibilitychange", onVis);
    on("pagehide", report);
    cleanups.push(() => document.removeEventListener("visibilitychange", onVis));
    return () => { cleanups.forEach((f) => f()); report(); };
  }, [path]);
  return null;
}
