"use client";
import { useEffect, useRef, useState } from "react";
import { V2 } from "@/lib/v2-texts";

/**
 * Vorher/Nachher zum Schieben, Start in der Mitte. Links Rohmaterial, rechts fertig geschnitten.
 * Mit heroLoop.src (stummes Video, 5 bis 8 Sekunden) läuft dasselbe Bild als Loop unter dem Regler; ohne Datei steht das Standbild.
 */
export default function HeroLoop({ t, lazy, alt = "" }: { t: { before: string; after: string; cap: [string, string, string] }; lazy?: boolean; alt?: string }) {
  const { src, poster, posterSmall } = V2.heroLoop;
  const { before, after } = t;
  const box = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);
  const [pos, setPos] = useState(50);
  useEffect(() => {
    if (!src || !box.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLoad(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [src]);
  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };
  const pic = (a: string) => <picture><source media="(max-width: 600px)" srcSet={posterSmall} /><img src={poster} alt={a} width={900} height={1350} fetchPriority={lazy ? "auto" : "high"} loading={lazy ? "lazy" : undefined} decoding="async" draggable={false} /></picture>;
  const img = pic(alt);
  return (
    <div
      className="hl" ref={box} style={{ ["--pos" as string]: `${pos}%` }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }}
    >
      <div className="hl-layer hl-after">
        {img}
        {src && load ? <video className="hl-video" src={src} poster={poster} muted loop autoPlay playsInline preload="none" aria-hidden="true" /> : null}
        <span className="hl-sub" aria-hidden="true">{t.cap[0]} <em>{t.cap[1]}</em> {t.cap[2]}</span>
        <span className="hl-tag hl-tag-on">{after}</span>
      </div>
      <div className="hl-layer hl-before" aria-hidden="true">{pic("")}<span className="hl-tag">{before}</span></div>
      <span className="hl-line" aria-hidden="true"><i><svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></i></span>
      <input className="hl-range" type="range" min={0} max={100} step={0.5} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label={`${before} und ${after} vergleichen`} />
    </div>
  );
}
