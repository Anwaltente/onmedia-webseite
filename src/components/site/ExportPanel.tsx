"use client";
import { useEffect, useRef, useState } from "react";

/** Abschluss als "Export": Der Balken füllt sich, sobald du hier ankommst. */
export default function ExportPanel({ title, primary, secondary, secondaryHref, contact, L }: { title: string; primary: string; secondary: string; secondaryHref: string; L: Record<string, string>; contact: { email: string; whatsapp: string; bookingUrl: string } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return setPct(100);
    let id = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      let v = 0; id = window.setInterval(() => { v += 4; setPct(Math.min(100, v)); if (v >= 100) clearInterval(id); }, 28);
    }, { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => { io.disconnect(); clearInterval(id); };
  }, []);
  return (
    <div ref={ref} className="nle-panel export">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.exportWord} · {pct >= 100 ? L.exportDone : L.exportBusy}</span><span className="nle-tc">{pct}%</span></div>
      <div className="export-body">
        <div className="export-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        <h2>{title}</h2>
        <div className="cta-row center">
          <a className="btn" href="/konfigurator">{primary}</a>
          <a className="btn ghost" href={secondaryHref}>{secondary}</a>
        </div>
        <p className="export-contact">
          {contact.whatsapp && <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">{L.whatsapp}</a>}
          {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
          {contact.bookingUrl && <a href={contact.bookingUrl} target="_blank" rel="noopener noreferrer">{L.booking}</a>}
        </p>
      </div>
    </div>
  );
}
