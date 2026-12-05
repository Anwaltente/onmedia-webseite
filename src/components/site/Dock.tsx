"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { reducedMotion, useScrollProgress } from "./useScroll";
import { evt } from "@/lib/track";

type Item = { id: string; label: string };
type Seg = Item & { left: number; width: number };

/**
 * Mini-Sequenz am unteren Rand: Jede Sektion ist ein Clip, der Playhead zeigt, wo du auf der Seite bist.
 * Klick oder Ziehen springt, Play scrollt von allein. Rechts bleibt der Hauptbutton immer erreichbar.
 */
export default function Dock({ items, cta, trial }: { items: Item[]; cta: string; trial: string }) {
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
    let raf = 0, last = performance.now();
    const stop = () => setPlaying(false);
    const tick = (now: number) => {
      scrollBy(0, ((now - last) / 1000) * 150); last = now;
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
    scrollTo({ top: f * (document.documentElement.scrollHeight - innerHeight), behavior: "auto" });
  };

  return (
    <div className="dock" role="region" aria-label="Seiten-Timeline">
      <button className="dock-play" aria-pressed={playing} aria-label={playing ? "Anhalten" : "Seite abspielen"} onClick={() => !reducedMotion() && setPlaying((v) => !v)}>
        {playing ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>}
      </button>
      <div
        ref={track} className="dock-track" aria-hidden="true"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX); }}
        onPointerMove={(e) => { if (e.buttons) seek(e.clientX); }}
      >
        {segs.map((s) => <span key={s.id} className={`dock-seg ${s.id === active ? "on" : ""}`} style={{ left: `${s.left}%`, width: `calc(${s.width}% - 2px)` }}><b>{s.label}</b></span>)}
        <i className="dock-ph" style={{ left: `${p * 100}%` }} />
      </div>
      <nav className="dock-jump" aria-label="Abschnitte">
        {segs.map((s) => <a key={s.id} href={`#${s.id}`} className="sr-only">{s.label}</a>)}
      </nav>
      <a className="btn small dock-cta dock-trial" href="/konfigurator?pfad=schnell" onClick={() => { evt("stickyBarClick", { ziel: "probe" }); evt("probeClick", { ort: "leiste" }); }}>{trial}</a>
      <a className="btn small ghost dock-cta" href="/konfigurator" onClick={() => evt("stickyBarClick", { ziel: "preis" })}>{cta}</a>
    </div>
  );
}
