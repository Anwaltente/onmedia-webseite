import { guardAdmin } from "@/lib/auth";
import { getHistory, restore } from "@/lib/config-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const history = await getHistory();
  return Response.json({ versions: history.map((v) => ({ version: v.version, savedAt: v.savedAt })) });
}

/** Zurücksetzen auf eine frühere Version. Die Version wird als neue Version veröffentlicht. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const v = await restore(Number(body?.version));
  if (!v) return Response.json({ error: "Diese Version gibt es nicht." }, { status: 404 });
  return Response.json({ ok: true, version: v.version });
}
