"use client";
import { useEffect, useRef, useState } from "react";

type Step = { title: string; time: string; text: string; points: string[] };

/** Ablauf als animierte Strecke: Die Linie füllt sich beim Scrollen, jeder Schritt blendet ein und zeigt eine kleine Szene. */
export default function FlowShowcase({ steps }: { steps: Step[] }) {
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const [armed, setArmed] = useState(false);
  const [on, setOn] = useState<boolean[]>(() => steps.map(() => false));
  useEffect(() => {
    setArmed(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { setOn(steps.map(() => true)); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { const i = refs.current.indexOf(e.target as HTMLLIElement); if (i >= 0) setOn((o) => o.map((v, k) => v || k === i)); }
    }), { threshold: 0, rootMargin: "0px 0px -15% 0px" });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [steps]);
  const reached = on.lastIndexOf(true);
  return (
    <ol className="fs" data-armed={armed} style={{ ["--n" as string]: steps.length, ["--reach" as string]: reached + 1 }}>
      {steps.map((s, i) => (
        <li key={s.title} ref={(el) => { refs.current[i] = el; }} className="fs-step" data-on={on[i]}>
          <span className="fs-dot" aria-hidden="true">{i + 1}</span>
          <div className="fs-card">
            <div className="fs-scene" aria-hidden="true">
              {i === 0 && <div className="sc-up">{["Clip 1", "Clip 2", "Clip 3"].map((n) => <div key={n} className="sc-file"><span>{n}</span><i /></div>)}</div>}
              {i === 1 && <div className="sc-edit"><div className="sc-row"><i className="v1" /><i className="v2" /><i className="v3" /></div><div className="sc-row sc-thin"><i className="t1" /><i className="t2" /></div><b className="sc-ph" /><span className="sc-badge">48 h</span></div>}
              {i === 2 && <div className="sc-done"><div className="sc-frame"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></div><div className="sc-steps"><i /><i /><i /></div></div>}
            </div>
            <div className="fs-copy">
              <small>{s.time}</small>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
