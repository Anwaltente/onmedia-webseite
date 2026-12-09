import type { InstaChannel } from "@/lib/site";
import { optImg } from "@/lib/img";
import { instagramUrl } from "@/lib/site";
import Logo from "./Logo";

const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

const Camera = () => (
  <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" /></svg>
);

/**
 * Instagram Raster: Profilkopf und quadratische "Postings". Jedes Posting ist ein betreuter Kanal
 * und führt direkt zum Profil, weil eine Vorschau von Instagram nicht eingebettet werden kann.
 */
export default function InstagramGrid({ channels, L }: { channels: InstaChannel[]; L: Record<string, string> }) {
  return (
    <div className="nle-panel ig">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.igTitle}</span></div>
      <div className="ig-head">
        <span className="ig-avatar"><Logo size={56} /></span>
        <div>
          <b>ON-Media</b>
          <p>{L.igIntro}</p>
        </div>
        <span className="ig-count"><b>{channels.length}</b> {L.igChannels}</span>
      </div>
      <div className="ig-bar" aria-hidden="true"><svg className="ic-svg" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg></div>
      <ul className="ig-grid">
        {channels.map((c, i) => {
          const url = instagramUrl(c);
          const inner = (
            <>
              {c.image
                /* eslint-disable-next-line @next/next/no-img-element */
                ? <img src={optImg(c.image, 384)} alt="" loading="lazy" decoding="async" />
                : <i className="ig-ph" style={{ background: `linear-gradient(${130 + i * 20}deg, hsl(${18 + (hue(c.id) % 40)} 55% 34%), hsl(${(hue(c.id) % 40) + 348} 30% 15%))` }}><Camera /></i>}
              <span className="ig-cap">
                <b>{c.name}</b>
                {(c.handle || c.note) && <small>{c.handle ? `@${c.handle.replace(/^@/, "")}` : c.note}</small>}
              </span>
              {url && <span className="ig-open"><Camera />{L.igOpen}</span>}
            </>
          );
          return (
            <li key={c.id}>
              {url
                ? <a className="ig-tile" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${c.name}, ${L.igOpen}`}>{inner}</a>
                : <div className="ig-tile">{inner}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
