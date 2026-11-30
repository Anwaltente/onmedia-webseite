import { customerSetPasswordByLink } from "@/lib/customers";
import { cutterSetOwnPassword } from "@/lib/cutters";
import { consumeResetToken, peekResetToken } from "@/lib/tokens";
import { createSession, sameOrigin } from "@/lib/portal-auth";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Passwort über den Einmal Link setzen (Einladung oder Zurücksetzen). Danach ist man angemeldet. */
export async function POST(req: Request) {
  const bad = sameOrigin(req);
  if (bad) return bad;
  const b = await req.json().catch(() => ({}));
  const token = typeof b.token === "string" ? b.token : "";
  const pw = typeof b.password === "string" ? b.password : "";
  if (!(await peekResetToken(token))) return Response.json({ error: "Der Link ist abgelaufen oder wurde schon benutzt. Bitte fordere einen neuen an." }, { status: 400 });
  if (pw.length < 10) return Response.json({ error: "Bitte mindestens 10 Zeichen wählen." }, { status: 400 });
  const rec = (await consumeResetToken(token))!;
  const r = rec.role === "customer" ? await customerSetPasswordByLink(rec.id, pw) : await cutterSetOwnPassword(rec.id, pw);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  await audit({ role: rec.role, label: rec.id }, "Passwort über Link gesetzt");
  await createSession(rec.role, rec.id);
  return Response.json({ ok: true, to: rec.role === "customer" ? "/kunde" : "/cutter" });
}
