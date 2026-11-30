"use client";
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "./useScroll";

type Step = { title: string; text: string; badge: string };
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

const RAW = [{ l: 2, w: 20 }, { l: 25, w: 14 }, { l: 42, w: 26 }, { l: 71, w: 12 }, { l: 86, w: 12 }];
const V1 = [{ l: 2, w: 16 }, { l: 19, w: 11 }, { l: 31, w: 21 }, { l: 53, w: 13 }, { l: 67, w: 15 }, { l: 83, w: 15 }];
const V2 = [{ l: 5, w: 18, k: "flowClipTitle" }, { l: 35, w: 22, k: "flowClipSubs" }, { l: 68, w: 24, k: "flowClipGfx" }];
const WAVE = Array.from({ length: 64 }, (_, i) => 22 + Math.abs(Math.sin(i * 0.7) * 38) + ((i * 37) % 17));

const ICONS = [
  <svg key="u" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>,
  <svg key="s" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" /></svg>,
  <svg key="c" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>,
];

/**
 * Der Ablauf als Schnittfenster. Beim Scrollen läuft der Playhead: Material kommt rein, wird geschnitten,
 * bekommt Titel und Ton, du gibst Feedback, fertig. Ohne Scroll Effekt (reduzierte Bewegung) steht das fertige Bild da.
 */
export default function FlowTimeline({ steps, hours, L }: { steps: Step[]; hours: number; L: Record<string, string> }) {
  const outer = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (reducedMotion()) { setStill(true); setP(1); return; }
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = outer.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - innerHeight * 0.9;
      setP(clamp(-r.top / Math.max(1, span)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  const step = p < 0.33 ? 0 : p < 0.68 ? 1 : 2;
  const head = ease(seg(p, 0.34, 0.66)) * 100;
  const upload = seg(p, 0.02, 0.3);
  const done = seg(p, 0.86, 0.94);
  const flag = seg(p, 0.7, 0.76);
  const fixed = seg(p, 0.78, 0.84);
  const reveal = (l: number, w: number, lag = 0) => `inset(0 ${100 - clamp((head - l - lag) / w) * 100}% 0 0)`;
  const cur = steps[step] ?? steps[0];

  return (
    <div ref={outer} className={`flow-scroll ${still ? "still" : ""}`}>
      <div className="flow-stick">
        <div className="flow-steps" role="list">
          {steps.map((s, i) => (
            <div key={i} role="listitem" className="flow-step" data-on={i === step} data-done={i < step}>
              <span className="ic">{ICONS[i] ?? ICONS[2]}</span><b>{s.badge}</b>
            </div>
          ))}
        </div>

        <div className="nle-panel tl">
          <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.flowBarTitle}</span>
            <span className="nle-tc">{Math.round((head / 100) * hours).toString().padStart(2, "0")} h</span></div>
          <div className="tl-ruler"><span>0 h</span><span>{Math.round(hours / 2)} h</span><span>{hours} h</span></div>

          <div className="tl-row"><b className="tl-head">{L.flowRaw}</b>
            <div className="tl-lane">
              {RAW.map((c, i) => { const a = ease(seg(p, 0.03 + i * 0.05, 0.1 + i * 0.05)); return <i key={i} className="cl raw" style={{ left: `${c.l}%`, width: `${c.w}%`, opacity: a, transform: `translateY(${(1 - a) * -22}px)` }} />; })}
              <span className="up" style={{ opacity: upload > 0 && upload < 1 ? 1 : 0 }}><i style={{ width: `${upload * 100}%` }} /></span>
            </div></div>
          <div className="tl-row"><b className="tl-head">V1<br /><small>{L.flowCut}</small></b>
            <div className="tl-lane">{V1.map((c, i) => <i key={i} className="cl main" data-fix={i === 3 && fixed > 0} style={{ left: `${c.l}%`, width: `${c.w}%`, clipPath: reveal(c.l, c.w) }} />)}
              {V1.slice(1).map((c, i) => <u key={i} className="cut" style={{ left: `${c.l - 0.6}%`, opacity: head > c.l ? 1 : 0 }} />)}</div></div>
          <div className="tl-row"><b className="tl-head">V2<br /><small>{L.flowTitles}</small></b>
            <div className="tl-lane">{V2.map((c, i) => <i key={i} className="cl fxc" style={{ left: `${c.l}%`, width: `${c.w}%`, clipPath: reveal(c.l, c.w, 3) }}><span>{L[c.k]}</span></i>)}</div></div>
          <div className="tl-row"><b className="tl-head">A1<br /><small>{L.flowAudio}</small></b>
            <div className="tl-lane"><div className="wave" style={{ clipPath: `inset(0 ${100 - head}% 0 0)` }}>{WAVE.map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div></div></div>

          <div className="tl-over" aria-hidden="true">
            <i className="ph" style={{ left: `${head}%`, opacity: p > 0.3 ? 1 : 0.0 }} />
            <span className="flag" style={{ left: "58%", opacity: flag, transform: `translate(-50%, ${(1 - flag) * -10}px)` }} data-ok={fixed > 0.5}>{fixed > 0.5 ? L.flowOk : L.flowFeedback}</span>
            <span className="flash" style={{ left: "100%", opacity: done > 0 && done < 1 ? 1 - Math.abs(done - 0.5) * 2 : 0 }} />
          </div>
        </div>

        <div className="flow-cap">
          <span className="ic big">{ICONS[step] ?? ICONS[2]}</span>
          <div><h3>{cur.title}</h3><p>{cur.text}</p></div>
          <span className="done-badge" style={{ opacity: done, transform: `scale(${0.8 + done * 0.2})` }}>{L.flowDone}<small>{L.flowDoneSub}</small></span>
        </div>
      </div>
    </div>
  );
}
