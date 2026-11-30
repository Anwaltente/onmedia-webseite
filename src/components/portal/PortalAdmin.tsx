"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Config, Selection } from "@/lib/types";
import type { CutterView } from "@/lib/cutters";
import type { Doc } from "@/lib/docs";
import type { PortalSettings } from "@/lib/portal-settings";
import type { AuditEntry } from "@/lib/audit";
import type { ChangeRequest, Customer } from "@/lib/customers";
import { publicConfig } from "@/lib/sanitize";
import CustomersAdmin from "./CustomersAdmin";
import { StaffBoard } from "./Staff";
import SelectionForm from "./SelectionForm";

/** Verwaltungszentrale für den Kundenbereich: Kunden, Cutter, Gesamtboard, Änderungswünsche, Dokumente, Einstellungen, Protokoll. */

type Sub = "customers" | "cutters" | "board" | "changes" | "docs" | "settings" | "audit";
const SUBS: [Sub, string][] = [["customers", "Kunden"], ["cutters", "Cutter"], ["board", "Gesamtboard"], ["changes", "Änderungswünsche"], ["docs", "Dokumente"], ["settings", "Einstellungen"], ["audit", "Protokoll"]];
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genPassword = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => ALPHABET[n % ALPHABET.length]).join("");
const de = (d: string) => (d ? new Date(d.length > 10 ? d : `${d}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }) : "");

async function call<T = any>(url: string, method = "GET", body?: unknown, form?: FormData): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: form ?? (body ? JSON.stringify(body) : undefined) });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T };
}
const Note = ({ m }: { m: { t: string; err?: boolean } | null }) => (m ? <p className={m.err ? "error" : "callout"} role="status">{m.t}</p> : null);

export default function PortalAdmin({ cfg, L }: { cfg: Config; L: Record<string, string> }) {
  const [sub, setSub] = useState<Sub>("customers");
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Kundenbereich verwalten">
        {SUBS.map(([id, name]) => <button key={id} role="tab" className="tab" aria-selected={sub === id} onClick={() => setSub(id)}>{name}</button>)}
      </div>
      {sub === "customers" && <CustomersAdmin cfg={cfg} />}
      {sub === "cutters" && <CuttersAdmin />}
      {sub === "board" && <div className="panel"><StaffBoard L={L} mode="admin" loadUrl="/api/admin/board" patchBase="/api/admin/videos" filtersExtra /></div>}
      {sub === "changes" && <ChangesAdmin cfg={cfg} />}
      {sub === "docs" && <DocsAdmin />}
      {sub === "settings" && <SettingsAdmin />}
      {sub === "audit" && <AuditAdmin />}
    </>
  );
}

/* ------------------------------------------------------------------ Cutter */

function CuttersAdmin() {
  const [list, setList] = useState<CutterView[] | null>(null);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [m, setM] = useState<{ t: string; err?: boolean } | null>(null);
  const [f, setF] = useState({ name: "", email: "", password: genPassword() });
  const [invite, setInvite] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await call<{ cutters: CutterView[] }>("/api/admin/cutters");
    if (r.ok) setList(r.data.cutters);
    const b = await call<{ customers: { id: string; name: string }[] }>("/api/admin/board");
    if (b.ok) setCustomers(b.data.customers);
  }, []);
  useEffect(() => { load(); }, [load]);
  const create = async () => {
    const r = await call<{ error?: string }>("/api/admin/cutters", "POST", f);
    if (r.ok) { setM({ t: `Cutter ${f.name} angelegt. Startpasswort: ${f.password}` }); setF({ name: "", email: "", password: genPassword() }); load(); } else setM({ t: r.data.error ?? "Anlegen hat nicht geklappt.", err: true });
  };
  const patch = async (id: string, body: object, ok = "Gespeichert.") => { const r = await call<{ error?: string }>(`/api/admin/cutters/${id}`, "PATCH", body); setM({ t: r.ok ? ok : r.data.error ?? "Hat nicht geklappt.", err: !r.ok }); if (r.ok) load(); };
  const remove = async (c: CutterView) => { if (!confirm(`Cutter „${c.name}“ löschen?`)) return; await call(`/api/admin/cutters/${c.id}`, "DELETE"); load(); };
  const makeInvite = async (c: CutterView, mail: boolean) => { const r = await call<{ link?: string }>(`/api/admin/cutters/${c.id}/invite`, "POST", { mail }); if (r.ok && r.data.link) { setInvite(`${window.location.origin}${r.data.link}`); setM({ t: mail ? "Link per Mail gesendet." : "Link erzeugt." }); } };
  return (
    <div className="panel">
      <h2>Cutter{list ? ` (${list.length})` : ""}</h2>
      <p>Cutter dürfen nur Videos bearbeiten: Status, Link zum fertigen Video, Hinweis, Rückfrage und Zähler plus eins. Kunden, Preise und Einstellungen sind ihnen gesperrt. Anmelden unter <code>/cutter</code>.</p>
      <Note m={m} />
      <div className="item">
        <h3>Neuer Cutter</h3>
        <div className="grid">
          <label className="f"><span>Name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="f"><span>E-Mail-Adresse</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="f"><span>Startpasswort</span><input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        </div>
        <button className="btn" onClick={create}>Cutter anlegen</button>
      </div>
      {invite && <p className="callout">Einmal-Link (72 Stunden): <code style={{ overflowWrap: "anywhere" }}>{invite}</code></p>}
      {list?.map((c) => (
        <details key={c.id} className={`item ${c.blocked ? "off" : ""}`}>
          <summary className="cust-sum"><span className="cust-name"><b>{c.name}</b><small>{c.email}</small></span><span className="cust-chips">{c.blocked && <em className="cust-flag">gesperrt</em>}{c.mustChange && <em className="cust-flag soft">Startpasswort offen</em>}</span><span>{c.allCustomers ? "alle Kunden" : `${c.customerIds.length} Kunden`}</span></summary>
          <div className="cust-body">
            <label className="check"><input type="checkbox" checked={c.allCustomers} onChange={(e) => patch(c.id, { allCustomers: e.target.checked })} /><span>Sieht alle Kunden (aus: nur die zugeordneten)</span></label>
            {!c.allCustomers && (
              <fieldset className="cust-tiles"><legend>Zugeordnete Kunden</legend>
                {customers.map((k) => <label key={k.id} className="check"><input type="checkbox" checked={c.customerIds.includes(k.id)} onChange={(e) => patch(c.id, { customerIds: e.target.checked ? [...c.customerIds, k.id] : c.customerIds.filter((x) => x !== k.id) })} /><span>{k.name}</span></label>)}
                {customers.length === 0 && <small>Noch keine Kunden.</small>}
              </fieldset>
            )}
            <label className="check"><input type="checkbox" checked={c.notify} onChange={(e) => patch(c.id, { notify: e.target.checked })} /><span>E-Mail bei neuen Einreichungen</span></label>
            <p className="fine">Letzter Login: {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString("de-DE") : "noch nie"}</p>
            <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
              <button className="btn ghost small" onClick={() => patch(c.id, { blocked: !c.blocked }, c.blocked ? "Entsperrt." : "Gesperrt.")}>{c.blocked ? "Entsperren" : "Sperren"}</button>
              <button className="btn ghost small" onClick={() => makeInvite(c, false)}>Einladungs- oder Zurücksetzen-Link</button>
              <button className="btn ghost small" onClick={() => makeInvite(c, true)}>Link per Mail senden</button>
              <button className="btn ghost small" onClick={() => { const pw = genPassword(); patch(c.id, { password: pw }, `Neues Passwort: ${pw}`); }}>Neues Passwort setzen</button>
              <button className="btn ghost small" onClick={() => remove(c)}>Löschen</button>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Änderungswünsche */

type Row = { customer: Omit<Customer, "passwordHash">; request: ChangeRequest; nowPrice: number | null; newPrice: number | null };

function ChangesAdmin({ cfg }: { cfg: Config }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [m, setM] = useState<{ t: string; err?: boolean } | null>(null);
  const [adjust, setAdjust] = useState<{ id: string; sel: Selection } | null>(null);
  const pub = useMemo(() => publicConfig(cfg), [cfg]);
  const load = useCallback(async () => { const r = await call<{ changes: Row[] }>("/api/admin/changes"); if (r.ok) setRows(r.data.changes); }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (id: string, decision: "approve" | "reject", selection?: Selection) => {
    const note = decision === "reject" ? prompt("Kurze Begründung für den Kunden (optional)") ?? "" : undefined;
    const r = await call<{ error?: string }>("/api/admin/changes", "POST", { id, decision, selection, note });
    setM({ t: r.ok ? (decision === "approve" ? "Angenommen." : "Abgelehnt.") : r.data.error ?? "Hat nicht geklappt.", err: !r.ok });
    setAdjust(null);
    load();
  };
  const eur = (n: number | null) => (n == null ? "auf Anfrage" : `${n.toLocaleString("de-DE")} Euro`);
  const label = { pending: "wartet auf dich", approved: "bestätigt", rejected: "abgelehnt" } as const;
  return (
    <div className="panel">
      <h2>Änderungswünsche</h2>
      <p>Kunden können ihr Paket für den nächsten Vertragsmonat ändern. Ob Wünsche automatisch gelten oder deine Freigabe brauchen, stellst du je Kunde ein. Den Stichtag stellst du unter Einstellungen ein.</p>
      <Note m={m} />
      {rows === null && <p>Lädt …</p>}
      {rows?.length === 0 && <p className="callout">Keine Änderungswünsche.</p>}
      {rows?.map((r) => (
        <div key={r.customer.id} className={`item ${r.request.status === "pending" ? "" : "off"}`}>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <b>{r.customer.company || r.customer.name}</b>
            <span className={`cust-flag ${r.request.status === "pending" ? "" : "soft"}`}>{label[r.request.status]}</span>
          </div>
          <p className="fine">Gilt ab {de(r.request.validFrom)}. Gestellt am {de(r.request.createdAt)}. Richtwert jetzt {eur(r.nowPrice)}, neu {eur(r.newPrice)} pro Monat.</p>
          <p className="fine">Neu: {r.request.selection.kinds.short ? `${r.request.selection.qtyShort} Kurzvideos` : ""}{r.request.selection.kinds.short && r.request.selection.kinds.long ? ", " : ""}{r.request.selection.kinds.long ? `${r.request.selection.qtyLong} Langvideos à ${r.request.selection.longMinutes} Minuten` : ""}</p>
          {r.request.note && <p className="fine">Begründung: {r.request.note}</p>}
          {r.request.status === "pending" && (
            adjust?.id === r.customer.id ? (
              <div className="pt-editor"><SelectionForm cfg={pub} sel={adjust.sel} setSel={(sel) => setAdjust({ id: r.customer.id, sel })} />
                <div className="row" style={{ gap: 10 }}><button className="btn" onClick={() => decide(r.customer.id, "approve", adjust.sel)}>Angepasst annehmen</button><button className="btn ghost" onClick={() => setAdjust(null)}>Abbrechen</button></div></div>
            ) : (
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                <button className="btn" onClick={() => decide(r.customer.id, "approve")}>Annehmen</button>
                <button className="btn ghost" onClick={() => setAdjust({ id: r.customer.id, sel: r.request.selection })}>Anpassen und annehmen</button>
                <button className="btn ghost" onClick={() => decide(r.customer.id, "reject")}>Ablehnen</button>
              </div>
            )
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Dokumente */

function DocsAdmin() {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [m, setM] = useState<{ t: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await call<{ docs: Doc[] }>("/api/admin/documents"); if (r.ok) setDocs(r.data.docs); }, []);
  useEffect(() => { load(); }, [load]);
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const form = e.currentTarget;
    const r = await call<{ error?: string }>("/api/admin/documents", "POST", undefined, new FormData(form));
    setBusy(false);
    setM({ t: r.ok ? "Gespeichert." : r.data.error ?? "Hat nicht geklappt.", err: !r.ok });
    if (r.ok) { form.reset(); load(); }
  };
  const remove = async (d: Doc) => { if (!confirm(`„${d.title}“ löschen?`)) return; await call(`/api/admin/documents?id=${d.id}`, "DELETE"); load(); };
  const scopeName = { all: "alle Kunden", onboardingExtended: "bei gebuchtem erweiterten Onboarding", manual: "nur von Hand freigegeben" } as const;
  return (
    <div className="panel">
      <h2>Dokumente</h2>
      <p>PDFs bis 3 MB. Kunden laden sie über Links, die 5 Minuten gelten. Das Standard-Onboarding sehen alle, das erweiterte nur bei Buchung. Je Kunde kannst du das unter Kunden von Hand ändern. Eine neue Datei beim gleichen Dokument ersetzt die alte als neue Version.</p>
      <Note m={m} />
      <form className="item" onSubmit={send}>
        <h3>Neues Dokument</h3>
        <div className="grid">
          <label className="f"><span>Titel</span><input name="title" required /></label>
          <label className="f"><span>Beschreibung (kurz)</span><input name="description" /></label>
          <label className="f"><span>Sichtbar für</span><select name="scope" defaultValue="all"><option value="all">Alle Kunden</option><option value="onboardingExtended">Kunden mit erweitertem Onboarding</option><option value="manual">Nur von Hand freigegeben</option></select></label>
          <label className="f"><span>PDF-Datei</span><input name="file" type="file" accept="application/pdf" required /></label>
        </div>
        <button className="btn" disabled={busy}>Hochladen</button>
      </form>
      {docs?.map((d) => (
        <form key={d.id} className="item" onSubmit={send}>
          <input type="hidden" name="id" value={d.id} />
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}><b>{d.title}</b><small>Version {d.version}, {Math.round(d.size / 1024)} KB, {de(d.updatedAt)}</small></div>
          <div className="grid">
            <label className="f"><span>Titel</span><input name="title" defaultValue={d.title} required /></label>
            <label className="f"><span>Beschreibung</span><input name="description" defaultValue={d.description} /></label>
            <label className="f"><span>Sichtbar für ({scopeName[d.scope]})</span><select name="scope" defaultValue={d.scope}><option value="all">Alle Kunden</option><option value="onboardingExtended">Kunden mit erweitertem Onboarding</option><option value="manual">Nur von Hand freigegeben</option></select></label>
            <label className="f"><span>Neue Version hochladen (optional)</span><input name="file" type="file" accept="application/pdf" /></label>
          </div>
          <div className="row" style={{ gap: 10 }}><button className="btn" disabled={busy}>Speichern</button><button type="button" className="btn ghost" onClick={() => remove(d)}>Löschen</button></div>
        </form>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Einstellungen */

function SettingsAdmin() {
  const [s, setS] = useState<PortalSettings | null>(null);
  const [m, setM] = useState<{ t: string; err?: boolean } | null>(null);
  useEffect(() => { call<{ settings: PortalSettings }>("/api/admin/portal-settings").then((r) => r.ok && setS(r.data.settings)); }, []);
  if (!s) return <div className="panel"><p>Lädt …</p></div>;
  const save = async () => { const r = await call<{ settings: PortalSettings; error?: string }>("/api/admin/portal-settings", "PUT", s); setM({ t: r.ok ? "Gespeichert." : r.data.error ?? "Hat nicht geklappt.", err: !r.ok }); if (r.ok) setS(r.data.settings); };
  const purge = async () => { if (!confirm(`Fertige Einreichungen älter als ${s.retentionMonths} Monate endgültig löschen?`)) return; const r = await call<{ videos: number; entries: number }>("/api/admin/purge", "POST", {}); setM({ t: r.ok ? `${r.data.videos} Einreichungen und ${r.data.entries} Protokolleinträge gelöscht.` : "Hat nicht geklappt.", err: !r.ok }); };
  const names: Record<string, string> = { wishDate: "Wunschtermin", refs: "Referenzen", format: "Format", platform: "Plattform", targetMinutes: "Zielvideolänge", assets: "Musik, Logos, Schriften" };
  return (
    <div className="panel">
      <h2>Einstellungen des Kundenbereichs</h2>
      <Note m={m} />
      <h3>Pflichtfelder bei der Einreichung</h3>
      <p className="fine">Titel, Link zum Rohmaterial und Briefing sind immer Pflicht.</p>
      <div className="cust-opts">
        {(Object.keys(s.required) as (keyof typeof s.required)[]).map((k) => <label key={k} className="check"><input type="checkbox" checked={s.required[k]} onChange={(e) => setS({ ...s, required: { ...s.required, [k]: e.target.checked } })} /><span>{names[k]} ist Pflicht</span></label>)}
      </div>
      <h3>Erlaubte Anbieter für Links zum Rohmaterial</h3>
      <p className="fine">Pro Zeile: Name, dann die Adressen mit Komma getrennt. Zum Beispiel: <code>Dropbox: dropbox.com, db.tt</code></p>
      <textarea value={s.providers.map((p) => `${p.name}: ${p.hosts.join(", ")}`).join("\n")} rows={9}
        onChange={(e) => setS({ ...s, providers: e.target.value.split("\n").map((l) => { const [name, ...rest] = l.split(":"); return { name: (name ?? "").trim(), hosts: rest.join(":").split(",").map((h) => h.trim()).filter(Boolean) }; }).filter((p) => p.name) })} />
      <div className="grid">
        <label className="f"><span>Stichtag für Änderungswünsche (Tage vor dem nächsten Vertragsmonat)</span><input type="number" min={0} max={28} value={s.changeDeadlineDays} onChange={(e) => setS({ ...s, changeDeadlineDays: Number(e.target.value) })} /></label>
        <label className="f"><span>Standard für gleichzeitig offene Videos</span><input type="number" min={1} max={50} value={s.defaultQueueLimit} onChange={(e) => setS({ ...s, defaultQueueLimit: Number(e.target.value) })} /></label>
        <label className="f"><span>Aufbewahrung fertiger Einreichungen (Monate)</span><input type="number" min={1} max={120} value={s.retentionMonths} onChange={(e) => setS({ ...s, retentionMonths: Number(e.target.value) })} /></label>
      </div>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <button className="btn" onClick={save}>Speichern</button>
        <button className="btn ghost" onClick={purge}>Alte Einreichungen jetzt löschen</button>
      </div>
      <p className="fine">Hinweis: Datenschutzerklärung, Auftragsverarbeitung mit Agenturen und Hinweise im Portal solltest du rechtlich prüfen lassen.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Protokoll */

function AuditAdmin() {
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  useEffect(() => { call<{ entries: AuditEntry[] }>("/api/admin/audit").then((r) => r.ok && setRows(r.data.entries)); }, []);
  return (
    <div className="panel">
      <h2>Protokoll</h2>
      <p>Wer hat wann was geändert. Die letzten 300 Einträge.</p>
      {rows === null && <p>Lädt …</p>}
      {rows?.length === 0 && <p className="callout">Noch keine Einträge.</p>}
      <ul className="au-list">
        {rows?.map((e, i) => <li key={i}><time>{new Date(e.at).toLocaleString("de-DE")}</time><b>{e.actor}</b><span>{e.action}{e.target ? `: ${e.target}` : ""}{e.detail ? ` (${e.detail})` : ""}</span></li>)}
      </ul>
    </div>
  );
}
