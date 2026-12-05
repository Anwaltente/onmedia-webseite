"use client";
import { useEffect, useState } from "react";

/** Richtwert-Rechner im Abschnitt Preise: fragt den Server nach dem Richtwert (Einkauf und Marge bleiben dort) und führt in den Konfigurator. */
export default function MiniEstimate({ min, max, label, note, button, minMonthly, L }: {
  min: number; max: number; label: string; note: string; button: string; minMonthly: number; L: Record<string, string>;
}) {
  const lo = Math.max(1, min);
  const [n, setN] = useState(Math.min(Math.max(7, lo), max));
  const [res, setRes] = useState<{ monthly: number | null; belowMin: boolean } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/quote2", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify({ selection: { art: "short", qtyShort: n } }) });
        if (r.ok) { const d = await r.json(); setRes({ monthly: d.quote?.monthly ?? null, belowMin: false }); }
      } catch { /* abgebrochen oder offline: alte Zahl bleibt */ }
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [n]);
  const eur = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 0 });
  return (
    <div className="nle-panel mini">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.miniTitle}</span></div>
      <div className="mini-body">
      <label htmlFor="mini-n" className="mini-label">{label}</label>
      <div className="mini-row">
        <input id="mini-n" type="range" min={lo} max={max} step={1} value={n} style={{ ["--pct" as string]: `${((n - lo) / (max - lo)) * 100}%` }} onChange={(e) => setN(Number(e.target.value))} />
        <output className="mini-n" htmlFor="mini-n">{n}</output>
      </div>
      <p className="mini-price" aria-live="polite">
        {res === null ? "…" : res.monthly !== null ? <>{L.miniPre} <b>{eur(res.monthly)}</b> {L.miniUnit}</> : <span className="mini-below">{L.miniBelow.replace("{minMonthly}", eur(minMonthly))}</span>}
      </p>
      <p className="mini-note">{note}</p>
      <a className="btn" href={`/konfigurator?n=${n}`}>{button}</a>
      </div>
    </div>
  );
}
