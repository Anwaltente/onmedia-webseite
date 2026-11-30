import { verifyLogin } from "@/lib/customers";
import { createPortalSession, portalClearFails, portalFail, portalLockedOut, sameOrigin } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const bad = sameOrigin(req);
  if (bad) return bad;
  if (await portalLockedOut()) return Response.json({ error: "Zu viele Versuche. Bitte warte 15 Minuten." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const c = typeof body.email === "string" && typeof body.password === "string" ? await verifyLogin(body.email, body.password) : null;
  if (!c) {
    await portalFail();
    await new Promise((r) => setTimeout(r, 600));
    return Response.json({ error: "E-Mail-Adresse oder Passwort stimmt nicht." }, { status: 401 });
  }
  await portalClearFails();
  await createPortalSession(c.id);
  return Response.json({ ok: true });
}
