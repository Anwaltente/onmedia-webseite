import Logo from "./Logo";
import Reveal from "./Reveal";
import type { SiteConfig } from "@/lib/site";

/** Über mich: Logo, Name, drei Textblöcke und eine aufklappbare Historie. Reiner Servertext, das Aufklappen macht der Browser. */
export default function AboutSection({ a }: { a: SiteConfig["about"] }) {
  return (
    <section className="sec" id="ueber-mich">
      <div className="wrap">
        <h2>{a.title}</h2>
        <Reveal>
          <div className="nle-panel pad about">
            <div className="about-id">
              {a.logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="about-logo" src={a.logo} alt="" width={96} height={96} /> : <Logo size={96} />}
              <b className="about-name">{a.name}</b>
              <span className="about-role">{a.role}</span>
            </div>
            <div className="about-copy">
              {a.blocks.map((b, i) => <div key={i}><h3>{b.title}</h3><p>{b.text}</p></div>)}
              {a.history.length > 0 && (
                <details className="faq about-hist">
                  <summary>{a.historyTitle}</summary>
                  <ol>{a.history.map((h, i) => <li key={i}><b>{h.years}</b><span>{h.text}</span></li>)}</ol>
                </details>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
