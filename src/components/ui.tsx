"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Kleine Bausteine der Oberfläche. Alle per Tastatur und Touch bedienbar. */

export const Check = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg>
);

/** Große Auswahlkarte. mode "checkbox" für Mehrfachauswahl, "radio" für genau eine Option. */
export function Choice({ label, info, checked, onChange, locked, mode = "checkbox", children }: {
  label: string; info?: string; checked: boolean; onChange?: (next: boolean) => void; locked?: boolean; mode?: "checkbox" | "radio"; children?: ReactNode;
}) {
  return (
    <button
      type="button"
      role={mode}
      aria-checked={checked}
      aria-disabled={locked || undefined}
      className="choice"
      onClick={() => !locked && onChange?.(mode === "radio" ? true : !checked)}
    >
      <span className="choice-label">{label}</span>
      {info ? <span className="choice-info">{info}</span> : null}
      {children}
      <span className="tick"><Check /></span>
    </button>
  );
}

export function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="chip" aria-pressed={on} onClick={onClick}>
      {label}
    </button>
  );
}

const pct = (v: number, min: number, max: number) => (max === min ? 0 : ((v - min) / (max - min)) * 100);

/** Regler mit Zahlenanzeige, Zahleneingabe und Schnellwahl. */
export function NumberSlider({ label, value, min, max, step, presets, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number; presets?: number[]; unit: string; onChange: (v: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = (raw: string) => {
    const n = Math.round(Number(raw.replace(",", ".")));
    if (!Number.isFinite(n)) return setText(String(value));
    const clamped = Math.min(Math.max(n, min), max);
    onChange(clamped);
    setText(String(clamped));
  };
  return (
    <div className="slider">
      <div className="slider-head">
        <span className="group-title">{label}</span>
        <span className="slider-value" aria-hidden="true">{value}<small>{unit}</small></span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value} aria-label={label}
        style={{ ["--pct" as string]: `${pct(value, min, max)}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="ends" aria-hidden="true"><span>{min}</span><span>{max}</span></div>
      <div className="qty-row">
        <input
          className="num-input" inputMode="numeric" aria-label={`${label}, genaue Zahl`} value={text}
          onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ""))}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
        />
        {presets?.length ? (
          <div className="chips">
            {presets.filter((p) => p >= min && p <= max).map((p) => (
              <Chip key={p} label={String(p)} on={value === p} onClick={() => onChange(p)} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Regler mit benannten Stufen. Die Enden sind beschriftet, die gewählte Stufe steht groß darunter
 * mit ihrer Erklärung. Die Punkte sind antippbar.
 */
export function StepSlider({ label, levels, value, onChange, stepText }: {
  label: string; levels: { id: string; label: string; example: string }[]; value: string; onChange: (id: string) => void; stepText?: (n: number, total: number) => string;
}) {
  const idx = Math.max(0, levels.findIndex((l) => l.id === value));
  const max = levels.length - 1;
  const cur = levels[idx];
  return (
    <div className="slider">
      <input
        type="range" min={0} max={max} step={1} value={idx} aria-label={label}
        aria-valuetext={cur?.label}
        style={{ ["--pct" as string]: `${pct(idx, 0, max)}%` }}
        onChange={(e) => onChange(levels[Number(e.target.value)].id)}
      />
      <div className="ends" aria-hidden="true">
        <span>{levels[0]?.label}</span>
        <span>{max > 0 ? levels[max].label : ""}</span>
      </div>
      <div className="dots">
        {levels.map((l, i) => (
          <button key={l.id} type="button" className="dot" data-on={i <= idx} aria-label={l.label} aria-pressed={l.id === value} onClick={() => onChange(l.id)} />
        ))}
      </div>
      <div className="step-now" key={value}>
        <b>{cur?.label}</b>
        {stepText && max > 0 && <small>{stepText(idx + 1, levels.length)}</small>}
        <p>{cur?.example}</p>
      </div>
    </div>
  );
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="weniger" disabled={value <= min} onClick={() => onChange(value - 1)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="7" width="12" height="2" rx="1" fill="currentColor" /></svg></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="mehr" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/** Zahl, die weich hoch oder runter zählt. Respektiert reduzierte Bewegung. */
export function useCountUp(target: number | null, ms = 650): number | null {
  const [shown, setShown] = useState<number | null>(target);
  const from = useRef<number | null>(target);
  const raf = useRef(0);
  useEffect(() => {
    if (target === null) { setShown(null); from.current = null; return; }
    const start = from.current ?? target;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || start === target) { setShown(target); from.current = target; return; }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - t0) / ms, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      const v = start + (target - start) * eased;
      setShown(v);
      from.current = v;
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else { setShown(target); from.current = target; }
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms]);
  return shown;
}

export const fmt = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
/** Preis pro Video: ganze Euro, sonst zwei Nachkommastellen. */
export const fmtPrice = (n: number) => (Number.isInteger(n) ? n.toLocaleString("de-DE") : n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
