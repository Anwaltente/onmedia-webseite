import { guardAdmin } from "@/lib/auth";
import { listRequests, setNote, setStatus, type Status } from "@/lib/requests";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ requests: await listRequests() });
}

export async function PATCH(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  if (typeof body?.note === "string") return (await setNote(id, body.note)) ? Response.json({ ok: true }) : Response.json({ error: "Anfrage unbekannt." }, { status: 400 });
  const ok = await setStatus(id, body?.status as Status);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Anfrage oder Status unbekannt." }, { status: 400 });
}
