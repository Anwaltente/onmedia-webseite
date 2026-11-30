import { guardAdmin } from "@/lib/auth";
import { listRequests, toCsv } from "@/lib/requests";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const csv = toCsv(await listRequests());
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="anfragen-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
