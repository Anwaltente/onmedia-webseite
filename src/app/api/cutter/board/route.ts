import { guardCutter } from "@/lib/portal-auth";
import { listVideos } from "@/lib/videos";
import { listCustomers, periodStart } from "@/lib/customers";
import { cutterSees } from "@/lib/cutters";

export const dynamic = "force-dynamic";

/** Board für den Cutter: Videos und Kunden nur aus seinem Bereich, von den Kunden nur Firmenname, Paket und Zählerstand. */
export async function GET(req: Request) {
  const g = await guardCutter(req);
  if ("denied" in g) return g.denied;
  const cutter = g.cutter;
  const customers = (await listCustomers()).filter((c) => cutterSees(cutter, c.id)).map((c) => {
    const key = periodStart(c.startDate);
    const cur = c.produced[key] ?? c.produced[key.slice(0, 7)] ?? { short: 0, long: 0 };
    return { id: c.id, name: c.company || c.name, short: cur.short, long: cur.long, bookedShort: c.selection.kinds.short ? c.selection.qtyShort : 0, bookedLong: c.selection.kinds.long ? c.selection.qtyLong : 0 };
  });
  return Response.json({ me: { name: cutter.name, mustChange: cutter.mustChange }, videos: await listVideos({ role: "cutter", cutter }), customers });
}
