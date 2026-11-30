"use client";
import { useEffect, useState } from "react";
import { reducedMotion, timecode } from "./useScroll";

type Fx = { lut: boolean; subs: boolean; anim: boolean; wl: boolean };
const RACK: [keyof Fx, string, string][] = [["lut", "fxLut", "fxLutHint"], ["subs", "fxSubs", "fxSubsHint"], ["anim", "fxAnim", "fxAnimHint"], ["wl", "fxWl", "fxWlHint"]];

/**
 * Programmmonitor: links Rohmaterial, rechts "fertig". Die vier Schalter zeigen sofort, was wir daraus machen.
 * Einmal beim Laden schaltet er sich selbst durch, danach gehört er dir.
 */
export default function HeroStudio({ L }: { L: Record<string, string> }) {
  const WORDS = L.monWords.split(/\s+/).filter(Boolean);
  const [fx, setFx] = useState<Fx>({ lut: false, subs: false, anim: false, wl: false });
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setFx({ lut: true, subs: true, anim: true, wl: false }); return; }
    const order: (keyof Fx)[] = ["lut", "subs", "anim"];
    const ids = order.map((k, i) => setTimeout(() => setFx((f) => ({ ...f, [k]: true })), 900 + i * 800));
    const tick = setInterval(() => setT((x) => x + 0.1), 100);
    return () => { ids.forEach(clearTimeout); clearInterval(tick); };
  }, []);
  const on = Object.values(fx).filter(Boolean).length;
  return (
    <div className="nle-panel hero-mon">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.monTitle}</span><span className="nle-tc">{timecode(t % 600)}</span></div>
      <div className="mon" data-lut={fx.lut} data-subs={fx.subs} data-anim={fx.anim} data-wl={fx.wl}>
        <svg className="scene" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2640" /><stop offset=".55" stopColor="#c8623f" /><stop offset="1" stopColor="#ffb067" /></linearGradient>
            <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2a3a" /><stop offset="1" stopColor="#1d1620" /></linearGradient>
          </defs>
          <rect width="640" height="360" fill="url(#sky)" />
          <circle cx="470" cy="210" r="58" fill="#ffd9a0" opacity=".95" />
          <path d="M0 250 L90 190 L170 235 L260 170 L350 240 L430 200 L520 245 L640 185 V360 H0Z" fill="#4a3347" />
          <path d="M0 290 L110 240 L210 285 L330 235 L440 290 L560 250 L640 280 V360 H0Z" fill="url(#h1)" />
          <path d="M0 330 Q160 300 320 322 T640 310 V360 H0Z" fill="#120d14" />
          <path d="M300 360 L330 300 L350 300 L390 360Z" fill="#2c2230" />
        </svg>
        <div className="vig" />
        <div className="streaks" />
        <span className="mtag tl">{fx.lut ? L.monLookOn : L.monLookRaw}</span>
        <span className="mtag tr">{fx.wl ? L.monBrandWl : L.monBrand}</span>
        <div className="lower"><b>{L.monLower}</b><span>{L.monLowerSub}</span></div>
        <div className="subs-demo" aria-hidden="true">{WORDS.map((w, i) => <span key={w} style={{ animationDelay: `${i * 0.45}s` }}>{w}</span>)}</div>
        <span className="mtag bl">{on === 0 ? L.monStatus0 : on < 3 ? L.monStatus1 : L.monStatus2}</span>
      </div>
      <div className="rack" role="group" aria-label="Was wir aus deinem Material machen">
        {RACK.map(([k, a, h]) => (
          <button key={k} type="button" className="fx" role="switch" aria-checked={fx[k]} onClick={() => setFx((f) => ({ ...f, [k]: !f[k] }))}>
            <span><b>{L[a]}</b><small>{L[h]}</small></span><i className="sw" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
