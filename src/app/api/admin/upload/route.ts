import { put } from "@vercel/blob";
import { guardAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const OK = ["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/gif"];
const MAX = 4 * 1024 * 1024; // Vercel Funktionen erlauben 4,5 MB Body. Größeres (Videos): YouTube, Vimeo oder Link eintragen.

/** Bild hochladen (Vercel Blob). Ohne BLOB_READ_WRITE_TOKEN gibt es einen klaren Hinweis statt eines stillen Fehlers. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: "Upload nicht eingerichtet: Im Vercel Marketplace Blob hinzufügen (setzt BLOB_READ_WRITE_TOKEN). Bis dahin: Bild Link eintragen." }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Keine Datei." }, { status: 400 });
  if (!OK.includes(file.type)) return Response.json({ error: "Nur PNG, JPG, WebP, GIF oder SVG." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "Datei größer als 4 MB." }, { status: 400 });
  const name = file.name.replace(/[^\w.\-]+/g, "-").slice(0, 80);
  const blob = await put(`media/${name}`, file, { access: "public", addRandomSuffix: true });
  return Response.json({ url: blob.url, name });
}
