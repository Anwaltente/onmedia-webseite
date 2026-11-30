import { guardAdmin } from "@/lib/auth";
import { deleteVideo, getVideo, updateVideo, type MovePatch } from "@/lib/videos";
import { getCustomer } from "@/lib/customers";
import { mails, sendMail } from "@/lib/notify";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const patch: MovePatch = {};
  if (typeof b.status === "string") patch.status = b.status as MovePatch["status"];
  if (typeof b.downloadUrl === "string") patch.downloadUrl = b.downloadUrl;
  if (b.format === "short" || b.format === "long") patch.format = b.format;
  if (typeof b.cutterNote === "string") patch.cutterNote = b.cutterNote;
  if (b.flag === null || typeof b.flag === "string") patch.flag = b.flag;
  if (typeof b.estimatedDone === "string") patch.estimatedDone = b.estimatedDone;
  const r = await updateVideo({ role: "admin" }, id, patch);
  if (!r.ok) return Response.json({ error: r.error }, { status: r.code });
  const c = await getCustomer(r.video.customerId);
  if (c?.notifyEmail) {
    if (r.becameDone && c.emailOnDone) await sendMail({ to: c.email, ...mails.done(r.video.title) });
    if (r.newFlag && r.video.flag) await sendMail({ to: c.email, ...mails.question(r.video.title, r.video.flag.text) });
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const v = await getVideo(id);
  if (!v || !(await deleteVideo(id))) return Response.json({ error: "Video nicht gefunden." }, { status: 404 });
  await audit({ role: "admin", label: "Admin" }, "Video gelöscht", v.title);
  return Response.json({ ok: true });
}
