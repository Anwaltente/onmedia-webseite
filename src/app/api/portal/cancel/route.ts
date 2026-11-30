import { requestCancel } from "@/lib/customers";
import { guardCustomer } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

/** Kündigung. Erst nach der Mindestlaufzeit möglich, die Prüfung liegt in requestCancel. Der Admin sieht sie in der Kundenliste. */
export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const r = await requestCancel(g.customer.id);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  notifyAdmin(g.customer.name, g.customer.company, g.customer.email).catch(() => undefined);
  return Response.json({ ok: true, cancelRequestedOn: r.customer!.cancelRequestedOn });
}

/** Kurze Mail an dich, wenn Resend eingerichtet ist. Ohne Schlüssel passiert nichts, die Kündigung ist trotzdem gespeichert. */
async function notifyAdmin(name: string, company: string, email: string) {
  const key = process.env.RESEND_API_KEY, to = process.env.MAIL_TO, from = process.env.MAIL_FROM;
  if (!key || !to || !from) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], reply_to: email, subject: `Kündigung von ${company || name}`, text: `${name}${company ? `, ${company}` : ""} (${email}) hat im Kundenbereich gekündigt.` }),
  });
}
