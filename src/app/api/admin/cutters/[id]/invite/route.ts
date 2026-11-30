import { guardAdmin } from "@/lib/auth";
import { getCutter } from "@/lib/cutters";
import { createResetToken } from "@/lib/tokens";
import { mails, sendMail } from "@/lib/notify";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getCutter(id);
  if (!c) return Response.json({ error: "Cutter unbekannt." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const link = `/zugang?t=${await createResetToken("cutter", c.id)}`;
  const mailed = b.mail === true ? await sendMail({ to: c.email, ...mails.invite(c.name, link) }) : false;
  await audit({ role: "admin", label: "Admin" }, "Einladungslink für Cutter erzeugt", c.name, mailed ? "per Mail gesendet" : "nicht gemailt");
  return Response.json({ link, mailed });
}
