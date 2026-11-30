"use client";
import { useState } from "react";

/** Zwei-Klick-Lösung: Erst nach Klick verbindet sich der Browser mit YouTube oder Vimeo. */
export function embedUrl(url: string): string | null {
  const y = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/);
  if (y) return `https://www.youtube-nocookie.com/embed/${y[1]}?autoplay=1&rel=0`;
  const v = url.match(/vimeo\.com\/(\d+)/);
  if (v) return `https://player.vimeo.com/video/${v[1]}?autoplay=1&dnt=1`;
  return null;
}

/** Vorschaubild über den eigenen Server (nur YouTube). Leer, wenn keins möglich ist. */
export function ytThumb(url: string): string {
  const y = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/);
  return y ? `/api/thumb/${y[1]}` : "";
}

export default function VideoEmbed({ url, title, thumb, L }: { url: string; title: string; thumb?: string; L: Record<string, string> }) {
  const [on, setOn] = useState(false);
  const src = embedUrl(url);
  if (!src) return /\.(mp4|webm)(\?|$)/i.test(url) ? <video controls preload="none" poster={thumb || undefined} src={url} className="vid" /> : null;
  if (on) return <iframe className="vid" src={src} title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
  return (
    <div className="vid vid-consent" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}>
      <div>
        {L.videoConsent && <p>{L.videoConsent}</p>}
        <button className="btn small" onClick={() => setOn(true)}>{L.videoLoad} ({src.includes("vimeo") ? "Vimeo" : "YouTube"})</button>
        <p><a href="/datenschutz">{L.videoPrivacy}</a></p>
      </div>
    </div>
  );
}
