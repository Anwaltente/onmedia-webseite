"use client";
import { useEffect, useRef, useState } from "react";
import { optImg } from "@/lib/img";
import type { Reference } from "@/lib/site";
import VideoEmbed, { ytThumb } from "./VideoEmbed";
import BeforeAfter from "./BeforeAfter";

const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const tint = (r: Reference, i = 0) => {
  const h = 18 + (hue(r.id) % 40);
  return `linear-gradient(${120 + i * 25}deg, hsl(${h} 55% 32%), hsl(${h + 330} 30% 14%))`;
};

type View = { kind: "ba" | "video"; url: string; after?: string };
/** Was ein Besucher nach "Videos ansehen" sieht: Vorher-Nachher (falls vorhanden) und bis zu 3 YouTube oder Vimeo Videos. */
const views = (r: Reference): View[] => [
  ...(r.beforeUrl && r.afterUrl ? [{ kind: "ba" as const, url: r.beforeUrl, after: r.afterUrl }] : []),
  ...[r.videoUrl, ...(r.videos ?? [])].filter(Boolean).slice(0, 3).map((url) => ({ kind: "video" as const, url })),
];

const Chevron = ({ dir }: { dir: "l" | "r" }) => (
  <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><path d={dir === "l" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
);
const PlayIcon = () => <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg>;

/**
 * Referenzen als Filmstreifen: oben die große Bühne mit dem Vorschaubild des gewählten Kunden,
 * darunter alle Kunden als Bilder zum Durchklicken. Videos erscheinen erst nach "Videos ansehen".
 */
export default function ReferenceStudio({ refs, L }: { refs: Reference[]; L: Record<string, string> }) {
  const [i, setI] = useState(0);
  const [watch, setWatch] = useState(false);
  const [v, setV] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const r = refs[i] ?? refs[0];
  const list = r ? views(r) : [];
  const videoCount = list.filter((x) => x.kind === "video").length;

  // Nur der Filmstreifen scrollt seitlich zum gewählten Kunden, nie die Seite, und nicht beim ersten Laden.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = strip.current;
    const el = c?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!c || !el) return;
    const cr = c.getBoundingClientRect(), er = el.getBoundingClientRect();
    c.scrollTo({ left: c.scrollLeft + (er.left - cr.left) - (cr.width - er.width) / 2, behavior: "smooth" });
  }, [i]);

  if (!r) return null;
  const go = (n: number) => { setI((n + refs.length) % refs.length); setWatch(false); setV(0); };
  const cur = list[Math.min(v, list.length - 1)];
  const name = r.client || r.title;
  let vn = 0;

  return (
    <div className="nle-panel rs2">
      <div className="nle-title">
        <span className="dots"><i /><i /><i /></span>
        <span>{L.refTitle} · {String(i + 1).padStart(2, "0")}/{String(refs.length).padStart(2, "0")}</span>
      </div>

      <div className="rs2-stage" data-watch={watch}>
        {!watch ? (
          <>
            {r.thumb
              /* eslint-disable-next-line @next/next/no-img-element */
              ? <img key={r.id} className="rs2-img" src={optImg(r.thumb, 828)} alt={`${name}, Vorschau`} loading="lazy" decoding="async" />
              : <div key={r.id} className="rs2-img rs2-poster" style={{ background: tint(r, i) }} />}
            <div className="rs2-shade" />
            {refs.length > 1 && (
              <>
                <button className="rs2-nav prev" onClick={() => go(i - 1)} aria-label={L.refPrev}><Chevron dir="l" /></button>
                <button className="rs2-nav next" onClick={() => go(i + 1)} aria-label={L.refNext}><Chevron dir="r" /></button>
              </>
            )}
            <div className="rs2-cap" key={r.id + "cap"}>
              <p className="rs2-meta">{[r.industry, r.since && `${L.refSince} ${r.since}`].filter(Boolean).join(" · ")}</p>
              <h3>{name}</h3>
              {r.task && <p className="rs2-task">{r.task}</p>}
              {r.result && <p className="rs2-task"><b>{L.refResult}</b> {r.result}</p>}
              {r.tags.length > 0 && <p className="rs2-tags">{r.tags.map((t) => <span key={t}>{t}</span>)}</p>}
              <div className="rs2-actions">
                {list.length > 0 && <button className="btn rs2-watch" onClick={() => { setWatch(true); setV(0); }}><PlayIcon />{L.refWatch}{videoCount > 0 ? ` (${videoCount})` : ""}</button>}
                {r.link && <a className="btn ghost small" href={r.link} target="_blank" rel="noopener noreferrer">{L.refChannel}</a>}
              </div>
            </div>
          </>
        ) : (
          <div className="rs2-viewer">
            {cur?.kind === "ba"
              ? <BeforeAfter key={r.id + "ba"} before={cur.url} after={cur.after!} label={r.title} />
              : cur && <VideoEmbed key={r.id + cur.url} url={cur.url} title={`${name}, ${L.refVideo} ${v + 1}`} thumb={ytThumb(cur.url)} L={L} />}
          </div>
        )}
      </div>

      {watch && (
        <div className="rs2-vbar">
          <button className="btn ghost small" onClick={() => setWatch(false)}><Chevron dir="l" />{L.refBack}</button>
          {list.length > 1 && (
            <div className="rs2-vchips" role="tablist" aria-label={L.refMore}>
              {list.map((it, x) => (
                <button key={x} role="tab" aria-selected={x === v} onClick={() => setV(x)} className={it.kind === "video" ? "rs2-vt" : undefined}>
                  {it.kind === "video" && ytThumb(it.url) && <i style={{ backgroundImage: `url(${ytThumb(it.url)})` }} />}
                  <span>{it.kind === "ba" ? L.refBeforeAfter : `${L.refVideo} ${++vn}`}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        ref={strip} className="rs2-strip" role="tablist" aria-label={L.refTitle}
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }}
      >
        {refs.map((c, x) => (
          <button key={c.id} role="tab" aria-selected={x === i} tabIndex={x === i ? 0 : -1} className="rs2-frame" onClick={() => go(x)}>
            <span className="rs2-thumb">
              {c.thumb
                /* eslint-disable-next-line @next/next/no-img-element */
                ? <img src={optImg(c.thumb, 256)} alt="" loading="lazy" decoding="async" />
                : <i style={{ background: tint(c, x) }} />}
            </span>
            <b>{c.client || c.title}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
