/**
 * YouTube Vorschaubild über den eigenen Server. Der Browser des Besuchers spricht nur mit dieser Domain,
 * nicht mit Google. Erst der Klick auf "Video laden" verbindet ihn mit YouTube.
 */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]{6,20}$/.test(id)) return new Response("Nicht gefunden", { status: 404 });
  for (const name of ["maxresdefault", "hqdefault"]) {
    try {
      const r = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) continue;
      return new Response(await r.arrayBuffer(), {
        headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400" },
      });
    } catch { /* nächste Größe versuchen */ }
  }
  return new Response("Nicht gefunden", { status: 404 });
}
