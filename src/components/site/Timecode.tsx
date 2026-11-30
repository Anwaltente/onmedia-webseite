"use client";
import { timecode, useScrollProgress } from "./useScroll";

/** Zeitcode in der Kopfzeile: läuft mit dem Scrollen, wie ein Playhead durch die Seite (90 Sekunden Gesamtlänge). */
export default function Timecode() {
  const p = useScrollProgress();
  return <span className="tc" aria-hidden="true"><i>TC</i> {timecode(p * 90)}</span>;
}
