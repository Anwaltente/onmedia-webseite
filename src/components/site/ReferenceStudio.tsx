"use client";
import { useState } from "react";
import type { Reference } from "@/lib/site";
import VideoEmbed from "./VideoEmbed";
import BeforeAfter from "./BeforeAfter";

const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

/** Poster, wenn es noch kein Bild gibt: Name und Branche auf Farbfläche. Behauptet nichts, was nicht da ist. */
function Poster({ r, i }: { r: Reference; i: number }) {
  const h = 18 + (hue(r.id) % 40);
  return (
    <div className="poster" style={{ background: `linear-gradient(${120 + i * 25}deg, hsl(${h} 55% 32%), hsl(${h + 330} 30% 14%))` }}>
      <span>{r.client || r.title}</span><small>{r.industry}</small>
    </div>
  );
}

type Item = { kind: "ba" | "video" | "img"; url: string; after?: string };

/** Alle Medien einer Referenz: Vorher/Nachher, YouTube oder Vimeo-Links, Bilder. */
function items(r: Reference): Item[] {
  const out: Item[] = [];
  if (r.beforeUrl && r.afterUrl) out.push({ kind: "ba", url: r.beforeUrl, after: r.afterUrl });
  [r.videoUrl, ...(r.videos ?? [])].filter(Boolean).forEach((u) => out.push({ kind: "video", url: u }));
  [...(r.videoUrl ? [] : [r.thumb]), ...(r.images ?? [])].filter(Boolean).forEach((u) => out.push({ kind: "img", url: u }));
  return out;
}

/** Referenzen als Clips auf einer Spur. Klick lädt den Clip in den Monitor, rechts steht der Hintergrund dazu. */
export default function ReferenceStudio({ refs, L }: { refs: Reference[]; L: Record<string, string> }) {
  const [i, setI] = useState(0);
  const [m, setM] = useState(0);
  const r = refs[i] ?? refs[0];
  if (!r) return null;
  const list = items(r);
  const cur = list[Math.min(m, list.length - 1)];
  const media = !cur ? <Poster r={r} i={i} />
    : cur.kind === "ba" ? <BeforeAfter key={r.id + "ba"} before={cur.url} after={cur.after!} label={r.title} />
    : cur.kind === "video" ? <VideoEmbed key={r.id + cur.url} url={cur.url} title={r.title} thumb={r.thumb} L={L} />
    : /* eslint-disable-next-line @next/next/no-img-element */ <img className="vid" src={cur.url} alt={`${r.title}`} loading="lazy" />;
  return (
    <div className="nle-panel refstudio">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.refTitle} · {L.clipWord} {String(i + 1).padStart(2, "0")}/{String(refs.length).padStart(2, "0")}</span></div>
      <div className="rs-grid">
        <div className="rs-mon">
          {media}
          {list.length > 1 && (
            <div className="rs-media" role="tablist" aria-label={L.refMore}>
              {list.map((it, x) => (
                <button key={x} role="tab" aria-selected={x === m} onClick={() => setM(x)} aria-label={`${it.kind === "video" ? "Video" : it.kind === "ba" ? "Vorher-Nachher" : "Bild"} ${x + 1}`}>
                  <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true">{it.kind === "video" ? <path d="M7 5l12 7-12 7z" /> : it.kind === "ba" ? <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 4v16" /></> : <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-8 9" /></>}</svg> {x + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="rs-ins">
          <h3>{r.client || r.title}</h3>
          <p className="meta">{[r.industry, r.since && `${L.refSince} ${r.since}`].filter(Boolean).join(" · ")}</p>
          {r.task && <p>{r.task}</p>}
          {r.result && <p><b>{L.refResult}</b> {r.result}</p>}
          {r.tags.length > 0 && <p className="tags">{r.tags.map((t) => <span key={t}>{t}</span>)}</p>}
          {r.link && <a className="btn ghost small" href={r.link} target="_blank" rel="noopener noreferrer">{L.refChannel}</a>}
        </div>
      </div>
      <div className="rs-track" role="tablist" aria-label={L.refTitle}>
        {refs.map((c, x) => (
          <button key={c.id} role="tab" aria-selected={x === i} className="rs-clip" style={{ ["--h" as string]: 18 + (hue(c.id) % 40) }} onClick={(e) => { setI(x); setM(0); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }}>
            <span>{c.client || c.title}</span>
          </button>
        ))}
        <i className="rs-ph" style={{ left: `${((i + 0.5) / refs.length) * 100}%` }} aria-hidden="true" />
      </div>
    </div>
  );
}
