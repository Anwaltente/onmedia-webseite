"use client";
import { useState } from "react";
import { optImg } from "@/lib/img";

/** Vorher-Nachher-Regler. Per Tastatur und Touch bedienbar (normales Range Feld). */
export default function BeforeAfter({ before, after, label }: { before: string; after: string; label: string }) {
  const [p, setP] = useState(50);
  return (
    <div className="ba" style={{ ["--p" as string]: `${p}%` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={optImg(after, 828)} alt={`${label}, nachher`} loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ba-before" src={optImg(before, 828)} alt={`${label}, vorher`} loading="lazy" />
      <input type="range" min={0} max={100} value={p} aria-label={`${label}: Vorher-Nachher-Regler`} onChange={(e) => setP(Number(e.target.value))} />
    </div>
  );
}
