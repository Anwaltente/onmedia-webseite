import { guardCustomer } from "@/lib/portal-auth";
import { docsFor } from "@/lib/docs";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const docs = await docsFor(g.customer);
  return Response.json({ docs: docs.map(({ id, title, description, version, size, updatedAt }) => ({ id, title, description, version, size, updatedAt })) });
}
