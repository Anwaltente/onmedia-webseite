import { guardAdmin } from "@/lib/auth";
import { deleteDoc, listDocs, saveDoc, getDoc, type DocScope } from "@/lib/docs";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ docs: await listDocs() });
}

/** Neues Dokument oder neue Version (mit id): multipart mit title, description, scope und optional file. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const fd = await req.formData().catch(() => null);
  if (!fd) return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  const file = fd.get("file");
  const data = file instanceof File && file.size > 0 ? Buffer.from(await file.arrayBuffer()) : undefined;
  const r = await saveDoc({ id: String(fd.get("id") ?? "") || undefined, title: String(fd.get("title") ?? ""), description: String(fd.get("description") ?? ""), scope: String(fd.get("scope") ?? "all") as DocScope, fileName: file instanceof File ? file.name : undefined, data });
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  await audit({ role: "admin", label: "Admin" }, data ? "Dokument hochgeladen" : "Dokument geändert", r.doc.title, `Version ${r.doc.version}`);
  return Response.json({ doc: r.doc });
}

export async function DELETE(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const d = await getDoc(id);
  if (!d || !(await deleteDoc(id))) return Response.json({ error: "Dokument unbekannt." }, { status: 404 });
  await audit({ role: "admin", label: "Admin" }, "Dokument gelöscht", d.title);
  return Response.json({ ok: true });
}
