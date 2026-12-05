"use client";
import type { ReactNode } from "react";
import TrackLink from "./TrackLink";

export type AgencyLinks = { cal: string; whatsapp: string };

/** Kasten für Agenturen: kurzes Gespräch oder WhatsApp. Der Konfigurator bleibt voll nutzbar. */
export default function AgencyBox({ ort, links, t, children }: { ort: string; links: AgencyLinks; t: { text: string; cal: string; whatsapp: string }; children?: ReactNode }) {
  return (
    <div className="agency-box" role="note">
      <p><b>{t.text}</b></p>
      <div className="cta-row">
        <TrackLink className="btn" href={links.cal} newTab name="calClick" data={{ ort }}>{t.cal}</TrackLink>
        <TrackLink className="btn ghost" href={links.whatsapp} newTab name="whatsappClick" data={{ ort }}>{t.whatsapp}</TrackLink>
      </div>
      {children}
    </div>
  );
}
