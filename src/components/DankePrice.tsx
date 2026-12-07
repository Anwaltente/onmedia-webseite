"use client";
import { useEffect, useState } from "react";
import { fmtPrice } from "@/components/ui";

/** Zeigt den Preis pro Video aus der gerade gespeicherten Konfiguration (nur im Browser dieses Besuchers, sessionStorage). */
export default function DankePrice({ text }: { text: string }) {
  const [sum, setSum] = useState<string | null>(null);
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem("onmedia:last") ?? "null");
      if (!d || typeof d.perVideo !== "number") return;
      const per = d.perShort != null && d.perLong != null ? `${fmtPrice(d.perShort)} Euro pro Kurzvideo und ${fmtPrice(d.perLong)} Euro pro Langvideo` : `${fmtPrice(d.perVideo)} Euro pro Video`;
      setSum(`${d.billing === "bedarf" ? "" : "ab "}${per}${d.billing === "bedarf" || d.monthly == null ? "" : `, ${fmtPrice(d.monthly)} Euro im Monat`}`);
    } catch { /* nichts gespeichert */ }
  }, []);
  return sum ? <p style={{ fontSize: 19 }}><b>{text.replace("%sum%", sum)}</b></p> : null;
}
