/**
 * Datumsrechnung für Verträge, ohne Server-Abhängigkeiten (auch im Browser nutzbar).
 * Eine Vertragsperiode beginnt am Abschlusstag und läuft einen Monat: Beginn 30.11. heißt Perioden ab 30.11., 30.12., 30.01. und so weiter.
 */

/** Heutiges Datum in Deutschland, JJJJ-MM-TT. */
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

/** Addiert Monate zu einem Datum und begrenzt den Tag auf das Monatsende (31. Januar + 1 Monat = 28. Februar). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = m - 1 + n;
  const yy = y + Math.floor(t / 12);
  const mm = ((t % 12) + 12) % 12;
  const last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${String(mm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Wie viele volle Perioden seit Vertragsbeginn schon begonnen haben (0 = die erste). Immer vom Startdatum aus gerechnet, damit der Tag nicht abdriftet. */
function periodIndex(start: string, d: string): number {
  const months = (Number(d.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(d.slice(5, 7)) - Number(start.slice(5, 7));
  let n = Math.max(0, months);
  if (addMonths(start, n) > d) n = Math.max(0, n - 1);
  return n;
}

/** Beginn der laufenden Vertragsperiode. */
export const periodStart = (start: string, d = today()) => addMonths(start, periodIndex(start, d));

/** Beginn der nächsten Vertragsperiode. Ab diesem Tag gilt ein vorgemerkter Änderungswunsch. */
export const nextPeriodStart = (start: string, d = today()) => addMonths(start, periodIndex(start, d) + 1);

/** Der Tag vor einem Datum (letzter Tag einer Periode). */
export const dayBefore = (date: string): string => addDays(date, -1);

/** Datum plus (oder minus) Tage. */
export function addDays(date: string, n: number): string {
  const t = new Date(`${date}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
