import { verifyCutterLogin } from "@/lib/cutters";
import { createSession, loginClear, loginFail, lockedOut, sameOrigin } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const bad = sameOrigin(req);
  if (bad) return bad;
  if (await lockedOut("cutter")) return Response.json({ error: "Zu viele Versuche. Bitte warte 15 Minuten." }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  const c = typeof b.email === "string" && typeof b.password === "string" ? await verifyCutterLogin(b.email, b.password) : null;
  if (!c) {
    await loginFail("cutter");
    await new Promise((r) => setTimeout(r, 600));
    return Response.json({ error: "E-Mail-Adresse oder Passwort stimmt nicht." }, { status: 401 });
  }
  await loginClear("cutter");
  await createSession("cutter", c.id);
  return Response.json({ ok: true, mustChange: c.mustChange });
}
