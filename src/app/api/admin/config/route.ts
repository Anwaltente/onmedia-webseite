import { guardAdmin } from "@/lib/auth";
import { defaultSelection } from "@/lib/seed";
import { getDraft, getHistory, getPublished, saveDraft, validateConfig } from "@/lib/config-store";

export const dynamic = "force-dynamic";

/** Entwurf und veröffentlichte Fassung lesen. */
export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const history = await getHistory();
  const draft = await getDraft();
  return Response.json({
    draft,
    // Startauswahl für den Simulator kommt vom Server, damit keine Seed-Werte im Browser Code landen.
    defaultSelection: defaultSelection(draft),
    published: await getPublished(),
    currentVersion: history[0]?.version ?? 0,
  });
}

/** Entwurf speichern. */
export async function PUT(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const v = validateConfig(body?.config);
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });
  await saveDraft(v.config);
  return Response.json({ ok: true, config: v.config });
}
