"use client";
import { useEffect, useState } from "react";
import { fmtPrice } from "@/components/ui";

const put = (s: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [k, x]) => a.split(`%${k}%`).join(String(x)), s);

/**
 * Richtwert-Rechner im Abschnitt Preise. Hauptzahl ist der Preis pro Video.
 * Weil der Preis pro Video bei Monatsmenge kaum von der Menge abhängt, wirkt der Regler über eine Staffel:
 * die Stufen zeigen, wie der Preis pro Video mit der Menge sinkt, die aktive Stufe leuchtet, darunter steht der Monatspreis.
 * Bei Nach Bedarf gibt es keine Menge, nur den Preis pro Video.
 */
export default function MiniEstimate({ min, max, label, note, button, minMonthly, tiers, L }: {
  min: number; max: number; label: string; note: string; button: string; minMonthly: number; tiers: number[]; L: Record<string, string>;
}) {
  const lo = Math.max(1, min);
  const start = Math.min(Math.max(7, lo), max);
  const steps = [start, ...tiers.filter((t) => t > start && t <= max)];
  const [n, setN] = useState(start);
  const [bill, setBill] = useState<"monat" | "bedarf">("monat");
  const [res, setRes] = useState<{ monthly: number | null; perVideo: number | null } | null>(null);
  const [ladder, setLadder] = useState<(number | null)[]>([]);
  const ask = async (qty: number, billing: string, signal?: AbortSignal) => {
    const r = await fetch("/api/quote2", { method: "POST", headers: { "Content-Type": "application/json" }, signal, body: JSON.stringify({ selection: { platforms: ["instagram"], qtyShort: qty, billing } }) });
    return r.ok ? (await r.json()).quote : null;
  };
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try { const q = await ask(bill === "bedarf" ? start : n, bill, ctl.signal); if (q) setRes({ monthly: q.monthly ?? null, perVideo: q.perVideo ?? null }); } catch { /* alte Zahl bleibt */ }
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, bill]);
  // Staffel einmal laden: Preis pro Video bei den Mengen, ab denen ein Mengenrabatt gilt.
  useEffect(() => {
    let alive = true;
    Promise.all(steps.map((q) => ask(q, "monat").then((x) => x?.perVideo ?? null).catch(() => null))).then((v) => { if (alive) setLadder(v); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const eur = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 0 });
  const active = steps.reduce((a, s, i) => (n >= s ? i : a), 0);
  const bedarf = bill === "bedarf";
  return (
    <div className="nle-panel mini">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.miniTitle}</span></div>
      <div className="mini-body">
      <div className="mini-bill" role="group" aria-label="Abrechnung">
        <button type="button" aria-pressed={!bedarf} onClick={() => setBill("monat")}>{L.miniBillMonth}</button>
        <button type="button" aria-pressed={bedarf} onClick={() => setBill("bedarf")}>{L.miniBillNeed}</button>
      </div>
      {!bedarf && (
        <>
          <label htmlFor="mini-n" className="mini-label">{label}</label>
          <div className="mini-row">
            <input id="mini-n" type="range" min={lo} max={max} step={1} value={n} style={{ ["--pct" as string]: `${((n - lo) / (max - lo)) * 100}%` }} onChange={(e) => setN(Number(e.target.value))} />
            <output className="mini-n" htmlFor="mini-n">{n}</output>
          </div>
        </>
      )}
      <p className="mini-price" aria-live="polite">
        {res === null ? "…" : res.perVideo !== null && (bedarf || res.monthly !== null)
          ? <>{!bedarf && <>{L.miniPre} </>}<b>{fmtPrice(res.perVideo)}</b> {L.miniPerVideo}{!bedarf && res.monthly !== null && <><br /><span className="mini-below">{put(L.miniMonthly, { sum: eur(res.monthly) })}</span></>}</>
          : <>{L.miniBelow.replace("{minMonthly}", String(minMonthly))}</>}
      </p>
      {!bedarf && ladder.length > 1 && (
        <div className="mini-ladder-wrap">
          <p className="mini-ladder-t">{L.miniLadder}</p>
          <ol className="mini-ladder">
            {steps.map((s, i) => (
              <li key={s} aria-current={i === active ? "true" : undefined}><small>{put(L.miniLadderFrom, { n: s })}</small><b>{ladder[i] === null || ladder[i] === undefined ? "…" : fmtPrice(ladder[i]!)}</b></li>
            ))}
          </ol>
        </div>
      )}
      {bedarf && <p className="mini-note">{L.miniNoQty}</p>}
      <p className="mini-note">{note}</p>
      <a className="btn" href={`/konfigurator?n=${bedarf ? start : n}${bedarf ? "&b=bedarf" : ""}`}>{button}</a>
      </div>
    </div>
  );
}
