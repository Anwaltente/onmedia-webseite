import { guardCustomer } from "@/lib/portal-auth";
import { listVideos, queueInfo, submitVideo } from "@/lib/videos";
import { getSettings } from "@/lib/portal-settings";
import { getPublished } from "@/lib/config-store";
import { listCutters, cutterSees } from "@/lib/cutters";
import { mails, sendMail } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const c = g.customer;
  return Response.json({ videos: await listVideos({ role: "customer", customer: c }), queue: await queueInfo(c) });
}

export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const c = g.customer;
  const body = await req.json().catch(() => ({}));
  const cfg = await getPublished();
  const r = await submitVideo(c, body, await getSettings(), cfg.site.terms);
  if (!r.ok) return Response.json({ error: r.error, field: r.field }, { status: 400 });
  const v = r.video;
  // Mails: Kopie an den Kunden, Nachricht an dich und an die Cutter im Bereich. Best Effort, die Einreichung ist gespeichert.
  const name = c.company || c.name;
  if (c.notifyEmail) await sendMail({ to: c.email, ...mails.submittedCustomer(v.title, v.estimatedDone) });
  const team = mails.submittedTeam(name, v.title, v.rawUrl);
  await sendMail({ to: process.env.MAIL_TO ?? "", ...team });
  for (const cu of (await listCutters()).filter((x) => x.notify && !x.blocked && cutterSees(x, c.id))) await sendMail({ to: cu.email, ...team });
  return Response.json({ ok: true, video: { id: v.id, estimatedDone: v.estimatedDone } });
}
