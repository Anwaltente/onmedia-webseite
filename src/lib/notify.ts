/**
 * E-Mails über Resend (einfacher HTTP Aufruf). Ohne RESEND_API_KEY, MAIL_FROM passiert nichts, die Aktion ist trotzdem gespeichert.
 * Texte: Du-Form, kurz, keine Gedankenstriche, Markenname ON-Media.
 */

export type Mail = { to: string; subject: string; text: string; replyTo?: string };

export async function sendMail(m: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from || !m.to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
    });
    return res.ok;
  } catch { return false; }
}

const base = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const de = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

export const mails = {
  submittedCustomer: (title: string, estimated: string) => ({
    subject: `Dein Video "${title}" ist eingegangen`,
    text: `Danke, wir haben dein Video "${title}" bekommen.\n\nVoraussichtlich fertig bis: ${de(estimated)}.\nDen Stand siehst du jederzeit in deinem Kundenbereich: ${base()}/kunde\n\nON-Media`,
  }),
  submittedTeam: (company: string, title: string, rawUrl: string) => ({
    subject: `Neues Video von ${company}: ${title}`,
    text: `${company} hat ein Video eingereicht.\n\nTitel: ${title}\nRohmaterial: ${rawUrl}\n\nZum Board: ${base()}/cutter`,
  }),
  done: (title: string) => ({
    subject: `Dein Video "${title}" ist fertig`,
    text: `Dein Video "${title}" ist fertig. Den Download findest du in deinem Kundenbereich: ${base()}/kunde\n\nON-Media`,
  }),
  question: (title: string, text: string) => ({
    subject: `Rückfrage zu deinem Video "${title}"`,
    text: `Zu deinem Video "${title}" haben wir eine Rückfrage:\n\n${text}\n\nBitte schau in deinen Kundenbereich: ${base()}/kunde\n\nON-Media`,
  }),
  invite: (name: string, link: string) => ({
    subject: "Dein Zugang zu ON-Media",
    text: `Hallo ${name},\n\nhier kannst du dein Passwort festlegen. Der Link gilt 72 Stunden und nur einmal:\n${base()}${link}\n\nON-Media`,
  }),
  changeRequest: (company: string) => ({
    subject: `Änderungswunsch von ${company}`,
    text: `${company} möchte das Paket ab dem nächsten Vertragsmonat ändern. Bitte im Admin unter Kunden, Änderungswünsche prüfen.`,
  }),
};
