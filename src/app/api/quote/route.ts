import { activeConfig } from "@/lib/active-config";
import { computeQuote, normalizeSelection, toPublicQuote } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** Rechnet auf dem Server. Der Browser bekommt nur fertige Verkaufspreise. */
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }
  const { config } = await activeConfig(body?.preview === true);
  const selection = normalizeSelection(config, body?.selection);
  return Response.json(toPublicQuote(config, computeQuote(config, selection)), { headers: { "Cache-Control": "no-store" } });
}
