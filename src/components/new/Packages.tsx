"use client";
import { useState } from "react";
import { useN } from "./Texts";
import { evt } from "@/lib/track";
import { LeadButton } from "./Lead";

/** Pakete mit Umschalter. Standard ist immer "Für Unternehmen". Jeder Kartenbutton öffnet das Formular mit vorbelegtem Paket. */
export default function Packages() {
  const P = useN().pk;
  const [tab, setTab] = useState<"unternehmen" | "agentur">("unternehmen");
  const pick = (t: typeof tab) => { setTab(t); evt("tab_wechsel", { zielgruppe: t }); };
  return (
    <div className="nw-pk">
      <div className="reftabs-bar" role="tablist" aria-label={P.tabsAria}>
        {(["unternehmen", "agentur"] as const).map((t) => (
          <button key={t} role="tab" id={`nw-tab-${t}`} aria-selected={tab === t} aria-controls="nw-panel" onClick={() => pick(t)}>{P.tabs[t]}</button>
        ))}
      </div>
      <div id="nw-panel" role="tabpanel" aria-labelledby={`nw-tab-${tab}`}>
        {tab === "unternehmen" ? (
          <>
            <h3>{P.biz.title}</h3>
            <div className="nw-cards two">
              {P.biz.cards.map((c) => (
                <article key={c.id} className="nle-panel pad nw-card" data-rec={c.rec} data-pkg={c.id}>
                  {c.rec && <span className="nw-rec">{P.biz.recLabel}</span>}
                  <h4>{c.name}</h4>
                  <p className="nw-vid">{c.videos}</p>
                  <p className="nw-price"><b>{c.price}</b> <span>{P.biz.suffix}</span></p>
                  <ul>{P.biz.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                  <LeadButton stelle={`paket_${c.id}`} interest={c.id} who="unternehmen" className="btn nw-seen" />
                </article>
              ))}
            </div>
            <div className="nw-hint"><LeadButton stelle="sonderwunsch" interest="offen" className="btn ghost">{P.hint}</LeadButton></div>
          </>
        ) : (
          <>
            <h3>{P.agency.title}</h3>
            <div className="nw-cards three">
              {P.agency.cards.map((c) => (
                <article key={c.id} className="nle-panel pad nw-card" data-pkg={c.id}>
                  <h4>{c.name}</h4>
                  <p className="nw-price"><b>{c.price}</b> <span>{P.agency.suffix}</span></p>
                  <ul>{P.agency.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                  <LeadButton stelle={`paket_${c.id}`} interest={c.id} who="agentur" className="btn nw-seen" />
                </article>
              ))}
            </div>
            <p className="fine nw-hint">{P.kontingent}</p>
          </>
        )}
      </div>
    </div>
  );
}
