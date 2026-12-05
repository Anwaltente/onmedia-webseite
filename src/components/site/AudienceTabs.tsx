"use client";
import { useEffect, useState } from "react";
import type { SiteConfig } from "@/lib/site";
import AgencyBox, { type AgencyLinks } from "@/components/AgencyBox";

/** Zwei Einstiege als Presets, wie im Schnittprogramm. Die Auswahl ändert nur den Inhalt, nichts springt. */
export default function AudienceTabs({ items: all, links, agencyT }: { items: SiteConfig["audience"]["items"]; links: AgencyLinks; agencyT: { text: string; cal: string; whatsapp: string } }) {
  // Reihenfolge: Creator, Unternehmen, Agenturen
  const items = ["creator", "business", "agency"].map((id) => all.find((x) => x.id === id)).filter((x): x is SiteConfig["audience"]["items"][number] => !!x);
  const [i, setI] = useState(0);
  // Direktlinks für Kampagnen: /#fuer-agenturen und /#fuer-unternehmen wählen den passenden Reiter.
  useEffect(() => {
    const k = { "#fuer-agenturen": "agency", "#fuer-unternehmen": "business", "#fuer-creator": "creator" }[location.hash];
    const x = items.findIndex((it) => it.id === k);
    if (x >= 0) { setI(x); document.getElementById("fuer-wen")?.scrollIntoView(); }
  }, [items]);
  const cur = items[i] ?? items[0];
  if (!cur) return null;
  return (
    <div className="aud-wrap">
      <div className="presets" role="tablist" aria-label="Zielgruppe">
        {items.map((it, x) => (
          <button key={it.id} role="tab" id={`aud-${it.id}`} aria-selected={x === i} aria-controls="aud-panel" className="preset" onClick={() => setI(x)}>
            <span className="preset-ic" aria-hidden="true"><svg className="ic-svg" viewBox="0 0 24 24">{x === 0 ? <><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></> : x === 1 ? <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M3 13h18" /></> : <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3z" /></>}</svg></span>
            <b>{it.tab}</b>
          </button>
        ))}
      </div>
      <div id="aud-panel" role="tabpanel" aria-labelledby={`aud-${cur.id}`} className="nle-panel aud-card">
        <h3>{cur.headline}</h3>
        {cur.text && <p className="aud-text">{cur.text}</p>}
        <p className="tags big">{cur.examples.map((e) => <span key={e}>{e}</span>)}</p>
        <a className="btn" href="/konfigurator">{cur.button}</a>
        {cur.id === "agency" && <AgencyBox ort="fuer-agenturen" links={links} t={agencyT} />}
      </div>
    </div>
  );
}
