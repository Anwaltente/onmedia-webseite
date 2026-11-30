import { guardAdmin } from "@/lib/auth";
import { getCustomer } from "@/lib/customers";
import { createResetToken } from "@/lib/tokens";
import { mails, sendMail } from "@/lib/notify";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Einladung oder Zurücksetzen: erzeugt einen Einmal Link (72 Stunden) zum Passwort setzen und schickt ihn auf Wunsch per Mail. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getCustomer(id);
  if (!c) return Response.json({ error: "Kunde unbekannt." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const link = `/zugang?t=${await createResetToken("customer", c.id)}`;
  const mailed = b.mail === true ? await sendMail({ to: c.email, ...mails.invite(c.name, link) }) : false;
  await audit({ role: "admin", label: "Admin" }, "Einladungslink erzeugt", c.company || c.name, mailed ? "per Mail gesendet" : "nicht gemailt");
  return Response.json({ link, mailed });
}
