import { guardAdmin } from "@/lib/auth";
import { getDraft } from "@/lib/config-store";
import { computeQuote, normalizeSelection } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** Preis-Simulator: liefert die volle interne Rechnung mit Einkauf, Marge und Gewinn. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const config = await getDraft();
  return Response.json(computeQuote(config, normalizeSelection(config, body?.selection)));
}
