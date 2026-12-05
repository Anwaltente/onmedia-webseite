import { trackServer } from "@/lib/track-server";

export const dynamic = "force-dynamic";

/** Nimmt Messdaten der Seite entgegen (Aufruf, Verweildauer, Klicks, Konfigurator). Antwortet immer leer. */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length <= 8000) await trackServer(req, JSON.parse(raw));
  } catch { /* Messung darf die Seite nie stören */ }
  return new Response(null, { status: 204 });
}
