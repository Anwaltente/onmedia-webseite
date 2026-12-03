import { listCampaigns } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** Werbelink: /go/<kürzel> leitet auf die Zielseite und hängt das Kürzel an, damit der Besuch zugeordnet wird. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const camp = (await listCampaigns()).find((c) => c.slug === slug.toLowerCase());
  const url = new URL(camp?.target ?? "/", req.url);
  if (camp) {
    // Weitere Parameter des Links (zum Beispiel von Werbeplattformen) bleiben erhalten
    new URL(req.url).searchParams.forEach((v, k) => { if (k !== "c") url.searchParams.set(k, v); });
    url.searchParams.set("c", camp.slug);
  }
  return new Response(null, { status: 302, headers: { Location: url.pathname + url.search, "Cache-Control": "no-store" } });
}
