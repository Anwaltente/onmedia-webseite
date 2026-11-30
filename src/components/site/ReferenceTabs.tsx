"use client";
import { useState } from "react";
import type { InstaChannel, Reference } from "@/lib/site";
import ReferenceStudio from "./ReferenceStudio";
import InstagramGrid from "./InstagramGrid";

const YouTube = () => <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.5l5 2.5-5 2.5z" /></svg>;
const Camera = () => <svg className="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" /></svg>;

/** Umschalter zwischen YouTube Referenzen und Instagram Kanälen. Standard ist immer YouTube. */
export default function ReferenceTabs({ refs, channels, L }: { refs: Reference[]; channels: InstaChannel[]; L: Record<string, string> }) {
  const [tab, setTab] = useState<"yt" | "ig">(refs.length ? "yt" : "ig");
  const both = refs.length > 0 && channels.length > 0;
  return (
    <div className="reftabs">
      {both && (
        <div className="reftabs-bar" role="tablist" aria-label={L.tabAria}>
          <button role="tab" aria-selected={tab === "yt"} onClick={() => setTab("yt")}><YouTube />{L.tabYoutube}</button>
          <button role="tab" aria-selected={tab === "ig"} onClick={() => setTab("ig")}><Camera />{L.tabInstagram}</button>
        </div>
      )}
      {tab === "yt" && refs.length > 0 ? <ReferenceStudio refs={refs} L={L} /> : <InstagramGrid channels={channels} L={L} />}
    </div>
  );
}
