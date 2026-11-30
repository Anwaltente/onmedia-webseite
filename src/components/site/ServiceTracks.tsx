import type { SiteConfig } from "@/lib/site";

const TAGS = ["V1", "V2", "V3", "V4", "A1", "A2", "M1"];
const SPAN = [[0, 78], [8, 62], [4, 58], [14, 70], [2, 64], [20, 56], [10, 60]];

/** Leistungen als Spuren im Schnittfenster. Jede Spur ist ein Link in den Konfigurator. */
export default function ServiceTracks({ items, title }: { items: SiteConfig["services"]["items"]; title: string }) {
  return (
    <div className="nle-panel tracks">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{title}</span></div>
      {items.map((s, i) => {
        const [l, w] = SPAN[i % SPAN.length];
        return (
          <a key={s.title} data-k={TAGS[i % TAGS.length][0]} className="trk" href="/konfigurator" title={s.text}>
            <b className="tl-head">{TAGS[i % TAGS.length]}</b>
            <span className="trk-lane"><span className="trk-clip" style={{ marginLeft: `${l}%`, width: `${w}%`, ["--d" as string]: `${i * 70}ms` }}><strong>{s.title}</strong><em>{s.text}</em></span></span>
          </a>
        );
      })}
    </div>
  );
}
