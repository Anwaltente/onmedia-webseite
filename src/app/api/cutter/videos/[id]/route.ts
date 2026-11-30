import { guardCutter } from "@/lib/portal-auth";
import { updateVideo, type MovePatch } from "@/lib/videos";
import { getCustomer } from "@/lib/customers";
import { mails, sendMail } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Cutter: Status, Link zum fertigen Video, Format, Hinweis, Rückfrage und voraussichtliches Datum. Mehr nicht. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guardCutter(req);
  if ("denied" in g) return g.denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const patch: MovePatch = {};
  if (typeof b.status === "string") patch.status = b.status as MovePatch["status"];
  if (typeof b.downloadUrl === "string") patch.downloadUrl = b.downloadUrl;
  if (b.format === "short" || b.format === "long") patch.format = b.format;
  if (typeof b.cutterNote === "string") patch.cutterNote = b.cutterNote;
  if (b.flag === null || typeof b.flag === "string") patch.flag = b.flag;
  if (typeof b.estimatedDone === "string") patch.estimatedDone = b.estimatedDone;
  const r = await updateVideo({ role: "cutter", cutter: g.cutter }, id, patch);
  if (!r.ok) return Response.json({ error: r.error }, { status: r.code });
  const c = await getCustomer(r.video.customerId);
  if (c?.notifyEmail) {
    if (r.becameDone && c.emailOnDone) await sendMail({ to: c.email, ...mails.done(r.video.title) });
    if (r.newFlag && r.video.flag) await sendMail({ to: c.email, ...mails.question(r.video.title, r.video.flag.text) });
  }
  return Response.json({ ok: true });
}
