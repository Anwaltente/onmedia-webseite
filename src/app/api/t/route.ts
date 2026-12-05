import { cookies } from "next/headers";
import { isBot, record, visitorId } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** Nimmt Messdaten der Seite entgegen (Aufruf, Verweildauer, Klicks, Konfigurator). Antwortet immer leer. */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  // Eigene Besuche im Admin-Login zählen nicht mit
  if (isBot(ua) || (await cookies()).has("om_admin")) return new Response(null, { status: 204 });
  try {
    const raw = await req.text();
    if (raw.length > 8000) return new Response(null, { status: 204 });
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim();
    await record(JSON.parse(raw), visitorId(ip, ua), req.headers.get("x-vercel-ip-country") ?? "", req.headers.get("host") ?? "");
  } catch { /* Messung darf die Seite nie stören */ }
  return new Response(null, { status: 204 });
}
