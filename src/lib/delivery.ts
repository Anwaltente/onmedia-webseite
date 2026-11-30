import type { Terms } from "./site";
import { today } from "./contract-dates";

/** Frühester Liefertermin aus den zentralen Lieferzeiten. Werktage ohne Samstag und Sonntag, Feiertage sind nicht berücksichtigt. */

export function addBusinessDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d.toISOString().slice(0, 10);
}

/**
 * Kurzvideos: Normal {standardHours}, Express {expressHours}. Langvideos: {longDaysPer10Min} Werktage je angefangene 10 Minuten
 * (Express gilt nur für Kurzvideos). Die Frist beginnt, wenn das Material vollständig ist, hier: am Tag der Einreichung.
 */
export function earliestDelivery(t: Terms, o: { format?: "short" | "long" | ""; minutes?: number; express?: boolean }, from = today()): string {
  if (o.format === "long") return addBusinessDays(from, t.longDaysPer10Min * Math.max(1, Math.ceil((o.minutes ?? 10) / 10)));
  return addBusinessDays(from, Math.max(1, Math.ceil((o.express ? t.expressHours : t.standardHours) / 24)));
}
