import { adminEnabled, checkPassword, clearFails, clientIp, createSession, isLockedOut, passwordConfigured, registerFail } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminEnabled()) return new Response("Nicht gefunden", { status: 404 });
  if (!passwordConfigured()) return Response.json({ error: "Es ist noch kein Admin Passwort eingerichtet. Siehe README." }, { status: 503 });
  const ip = await clientIp();
  if (await isLockedOut(ip)) return Response.json({ error: "Zu viele Versuche. Bitte warte 15 Minuten." }, { status: 429 });

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    /* leer lassen */
  }
  const ok = typeof body.password === "string" && checkPassword(body.password);
  if (!ok) {
    await registerFail(ip);
    await new Promise((r) => setTimeout(r, 600)); // bremst Rätselraten zusätzlich
    return Response.json({ error: "Das Passwort stimmt nicht." }, { status: 401 });
  }
  await clearFails(ip);
  await createSession();
  return Response.json({ ok: true });
}
