"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useScrollProgress } from "./useScroll";
import { evt } from "@/lib/track";

type Item = { id: string; label: string };
type Seg = Item & { left: number; width: number };

/**
 * Mini-Sequenz am unteren Rand: Jede Sektion ist ein Clip, der Playhead zeigt, wo du auf der Seite bist.
 * Klick oder Ziehen springt, Play scrollt von allein. Rechts bleibt der Hauptbutton immer erreichbar.
 */
/** Springt sofort, auch wenn die Seite sonst weich scrollt (Safari kennt "instant" nicht in jeder Version). */
const jump = (top: number) => {
  const h = document.documentElement, old = h.style.scrollBehavior;
  h.style.scrollBehavior = "auto"; window.scrollTo(0, top); h.style.scrollBehavior = old;
};

export default function Dock({ items, cta, trial, slot, sticky }: { items: Item[]; cta: string; trial: string; slot?: React.ReactNode; sticky?: boolean }) {
  const p = useScrollProgress();
  const [segs, setSegs] = useState<Seg[]>([]);
  const [active, setActive] = useState(items[0]?.id);
  const [playing, setPlaying] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const tops = items.map((it) => { const el = document.getElementById(it.id); return el ? el.getBoundingClientRect().top + scrollY : null; });
    const out: Seg[] = [];
    items.forEach((it, i) => {
      const t = tops[i]; if (t === null) return;
      const next = tops.slice(i + 1).find((x) => x !== null) ?? max + innerHeight;
      out.push({ ...it, left: Math.min(100, (t / max) * 100), width: Math.max(4, ((Math.min(next, max) - Math.min(t, max)) / max) * 100) });
    });
    setSegs(out);
  }, [items]);
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    addEventListener("load", measure);
    return () => { ro.disconnect(); removeEventListener("load", measure); };
  }, [measure]);

  useEffect(() => {
    let cur = items[0]?.id;
    for (const it of items) { const el = document.getElementById(it.id); if (el && el.getBoundingClientRect().top <= innerHeight * 0.4) cur = it.id; }
    setActive(cur);
  }, [p, items]);

  // Play: scrollt gleichmäßig, bis du selbst eingreifst oder das Ende erreicht ist.
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now(), y = scrollY;
    const stop = () => setPlaying(false);
    const tick = (now: number) => {
      y += ((now - last) / 1000) * 150; last = now; jump(y);
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) return stop();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    addEventListener("wheel", stop, { passive: true }); addEventListener("touchstart", stop, { passive: true }); addEventListener("keydown", stop);
    return () => { cancelAnimationFrame(raf); removeEventListener("wheel", stop); removeEventListener("touchstart", stop); removeEventListener("keydown", stop); };
  }, [playing]);

  const seek = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    jump(f * (document.documentElement.scrollHeight - innerHeight));
  };

  // Die zwei Buttons erscheinen über der Leiste, aber nur wenn kein anderer Button dieser Art gerade im Bild ist.
  const [ctaVisible, setCtaVisible] = useState(false);
  useEffect(() => {
    if (sticky) {
      // Feste Regel: Der Button erscheint, sobald die Hero-Buttons aus dem Bild sind, und bleibt bis zum Abschluss. Kein Flackern zwischen den Abschnitten.
      const hero = document.querySelector<HTMLElement>(".hero-cta"), end = document.getElementById("abschluss");
      if (!hero) return;
      let past = false, atEnd = false;
      const upd = () => setCtaVisible(past && !atEnd);
      const a = new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; upd(); });
      const b = new IntersectionObserver(([e]) => { atEnd = e.isIntersecting || e.boundingClientRect.bottom < 0; upd(); }, { rootMargin: "0px 0px -20% 0px" }); // erreicht oder schon vorbei
      a.observe(hero); if (end) b.observe(end);
      return () => { a.disconnect(); b.disconnect(); };
    }
    const els = [...document.querySelectorAll<HTMLElement>(".hero-cta .btn, .tb-foot a, #export .btn, .nw-seen")];
    const inView = new Set<Element>();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
      setCtaVisible(inView.size === 0);
    }, { rootMargin: "0px 0px -72px 0px" }); // Bereich hinter der Leiste zählt nicht als sichtbar
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sticky]);

  return (
    <>
    <div className="dock-ctas" data-show={ctaVisible} aria-hidden={!ctaVisible}>
      {slot ?? <>
      <a className="btn small dock-cta dock-trial" tabIndex={ctaVisible ? 0 : -1} href="/konfigurator" onClick={() => evt("stickyBarClick", { ziel: "preis" })}>{cta}</a>
      <a className="btn small ghost dock-cta" tabIndex={ctaVisible ? 0 : -1} href="/konfigurator" onClick={() => { evt("stickyBarClick", { ziel: "probe" }); evt("probeClick", { ort: "leiste" }); }}>{trial}</a>
      </>}
    </div>
    <div className="dock" role="region" aria-label="Seiten-Timeline">
      <button className="dock-play" aria-pressed={playing} aria-label={playing ? "Anhalten" : "Seite abspielen"} onClick={() => setPlaying((v) => !v)}>
        {playing ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>}
      </button>
      <div
        ref={track} className="dock-track" aria-hidden="true" style={{ touchAction: "none" }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX); }}
        onPointerMove={(e) => { if (e.buttons) seek(e.clientX); }}
      >
        {segs.map((s) => <span key={s.id} className={`dock-seg ${s.id === active ? "on" : ""}`} style={{ left: `${s.left}%`, width: `calc(${s.width}% - 2px)` }}><b>{s.label}</b></span>)}
        <i className="dock-ph" style={{ left: `${p * 100}%` }} />
      </div>
      <nav className="dock-jump" aria-label="Abschnitte">
        {segs.map((s) => <a key={s.id} href={`#${s.id}`} className="sr-only">{s.label}</a>)}
      </nav>
    </div>
    </>
  );
}
