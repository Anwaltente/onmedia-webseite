"use client";
import { useEffect, useRef, useState } from "react";
import { V2 } from "@/lib/v2-texts";

/**
 * Vorher/Nachher als stummer Loop. Ohne Videodatei (heroLoop.src leer) steht ein Standbild mit Play-Symbol.
 * Das Video wird erst geladen, wenn der Bereich sichtbar ist.
 */
export default function HeroLoop() {
  const { src, poster, posterSmall, before, after } = V2.heroLoop;
  const box = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    if (!src || !box.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLoad(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [src]);
  return (
    <div className="hl" ref={box} role="img" aria-label={`${before} links, ${after} rechts`}>
      <div className="hl-side hl-before">
        <picture><source media="(max-width: 600px)" srcSet={posterSmall} /><img src={poster} alt="" width={900} height={1350} fetchPriority="low" decoding="async" /></picture>
        <span className="hl-tag">{before}</span>
      </div>
      <div className="hl-side hl-after">
        <picture><source media="(max-width: 600px)" srcSet={posterSmall} /><img src={poster} alt="" width={900} height={1350} fetchPriority="low" decoding="async" /></picture>
        <span className="hl-tag hl-tag-on">{after}</span>
        <span className="hl-sub" aria-hidden="true">Untertitel</span>
      </div>
      {src && load ? <video className="hl-video" src={src} poster={poster} muted loop autoPlay playsInline preload="none" aria-hidden="true" /> : null}
      {!src && <span className="hl-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5l12 7-12 7z" fill="currentColor" /></svg></span>}
    </div>
  );
}
