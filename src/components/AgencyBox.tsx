"use client";
import type { ReactNode } from "react";
import { V2 } from "@/lib/v2-texts";
import TrackLink from "./TrackLink";

export type AgencyLinks = { cal: string; whatsapp: string };

/** Kasten für Agenturen: kurzes Gespräch oder WhatsApp. Der Konfigurator bleibt voll nutzbar. */
export default function AgencyBox({ ort, links, children }: { ort: string; links: AgencyLinks; children?: ReactNode }) {
  return (
    <div className="agency-box" role="note">
      <p><b>{V2.agency.text}</b></p>
      <div className="cta-row">
        <TrackLink className="btn" href={links.cal} newTab name="calClick" data={{ ort }}>{V2.agency.cal}</TrackLink>
        <TrackLink className="btn ghost" href={links.whatsapp} newTab name="whatsappClick" data={{ ort }}>{V2.agency.whatsapp}</TrackLink>
      </div>
      {children}
    </div>
  );
}
