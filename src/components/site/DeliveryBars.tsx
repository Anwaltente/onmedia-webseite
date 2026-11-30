"use client";
import { useEffect, useRef, useState } from "react";
import type { Terms } from "@/lib/site";

/** Lieferzeiten als Balken, maßstabsgetreu. Die Zahlen kommen aus den zentralen Bedingungen im Admin. */
export default function DeliveryBars({ t, L }: { t: Terms; L: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return setOn(true);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.3 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const rows = [
    { l: L.barExpress, h: t.expressHours, v: `${t.expressHours} h`, hot: true },
    { l: L.barDraft, h: t.starterFirstDraftHours, v: `${t.starterFirstDraftHours} h` },
    { l: L.barStandard, h: t.standardHours, v: `${t.standardHours} h` },
    { l: L.barTotal, h: t.starterTotalDays * 24, v: `${t.starterTotalDays} ${L.barDays}` },
    { l: L.barLong, h: t.longDaysPer10Min * 24, v: `${t.longDaysPer10Min} ${L.barDays}` },
  ];
  const max = Math.max(...rows.map((r) => r.h));
  return (
    <div ref={ref} className="bars" data-on={on}>
      {rows.map((r, i) => (
        <div key={r.l} className="bar-row">
          <span className="bl">{r.l}</span>
          <span className="bt"><i data-hot={r.hot} style={{ width: on ? `${(r.h / max) * 100}%` : 0, transitionDelay: `${i * 90}ms` }} /></span>
          <b>{r.v}</b>
        </div>
      ))}
    </div>
  );
}
