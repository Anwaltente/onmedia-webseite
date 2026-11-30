"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Config, Selection } from "@/lib/types";
import type { Customer } from "@/lib/customers";
import { publicConfig } from "@/lib/sanitize";
import { defaultSelection } from "@/lib/seed";
import SelectionForm from "./SelectionForm";
import { addMonths, dayBefore, nextPeriodStart, periodStart } from "@/lib/contract-dates";

/** Kunden im Admin: suchen, anlegen, +1 Video, Passwort setzen, Paket und Vertrag bearbeiten. */

type AdminCustomer = Omit<Customer, "passwordHash">;
type Form = { name: string; company: string; email: string; phone: string; startDate: string; minTermMonths: number; notes: string };

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genPassword = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => ALPHABET[n % ALPHABET.length]).join("");
const dateDe = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

async function call<T = any>(url: string, method = "GET", body?: unknown): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T };
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="f"><span>{label}</span>{children}</label>;

function Fields({ v, set }: { v: Form; set: (f: Form) => void }) {
  const inp = (k: keyof Form, type = "text") => <input type={type} value={String(v[k])} onChange={(e) => set({ ...v, [k]: type === "number" ? Number(e.target.value) : e.target.value })} />;
  return (
    <div className="grid">
      <Field label="Name (Ansprechpartner)">{inp("name")}</Field>
      <Field label="Firma">{inp("company")}</Field>
      <Field label="E-Mail-Adresse (zugleich Login)">{inp("email", "email")}</Field>
      <Field label="Telefon">{inp("phone", "tel")}</Field>
      <Field label="Vertragsbeginn (JJJJ-MM-TT)">{inp("startDate")}</Field>
      <Field label="Mindestlaufzeit (Monate)">{inp("minTermMonths", "number")}</Field>
      <Field label="Interne Notiz (der Kunde sieht sie nie)"><textarea value={v.notes} onChange={(e) => set({ ...v, notes: e.target.value })} /></Field>
    </div>
  );
}

export default function CustomersAdmin({ cfg }: { cfg: Config }) {
  const pub = useMemo(() => publicConfig(cfg), [cfg]);
  const [q, setQ] = useState("");
  const [list, setList] = useState<AdminCustomer[] | null>(null);
  const [today, setToday] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async (query: string) => {
    const r = await call<{ customers: AdminCustomer[]; today: string }>(`/api/admin/customers?q=${encodeURIComponent(query)}`);
    if (r.ok) { setList(r.data.customers); setToday(r.data.today); } else setMsg({ text: (r.data as any).error ?? "Laden hat nicht geklappt.", err: true });
  }, []);
  useEffect(() => { clearTimeout(timer.current); timer.current = setTimeout(() => load(q), 220); return () => clearTimeout(timer.current); }, [q, load]);

  const replace = (c: AdminCustomer) => setList((l) => (l ?? []).map((x) => (x.id === c.id ? c : x)));
  const say = (text: string, err = false) => setMsg({ text, err });

  return (
    <div className="panel">
      <h2>Kunden{list ? ` (${list.length})` : ""}</h2>
      <p>Hier legst du die Zugänge zum Kundenbereich an. Du setzt das Startpasswort, der Kunde ändert es beim ersten Login einmal selbst. Danach ändert nur noch du es hier.</p>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <input type="search" aria-label="Kunden suchen" placeholder="Suchen nach Name, Firma, E-Mail, Telefon oder Notiz" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 260px", minHeight: 48 }} />
        <button className="btn" onClick={() => setCreating((v) => !v)}>{creating ? "Abbrechen" : "+ Kunde anlegen"}</button>
      </div>
      {msg && <p className={msg.err ? "error" : "callout"} role="status">{msg.text}</p>}
      {creating && <CreateForm cfg={cfg} pub={pub} onDone={(c) => { setCreating(false); say(`Zugang für ${c.company || c.name} angelegt.`); load(q); }} onError={(t) => say(t, true)} />}
      {list === null && <p>Lädt …</p>}
      {list?.length === 0 && <p className="callout">{q ? "Kein Kunde gefunden." : "Noch kein Kunde angelegt."}</p>}
      {list?.map((c) => <CustomerCard key={c.id} c={c} today={today} pub={pub} onChange={replace} onGone={() => { setList((l) => (l ?? []).filter((x) => x.id !== c.id)); say("Kunde gelöscht."); }} say={say} />)}
    </div>
  );
}

function CreateForm({ cfg, pub, onDone, onError }: { cfg: Config; pub: ReturnType<typeof publicConfig>; onDone: (c: AdminCustomer) => void; onError: (t: string) => void }) {
  const [v, setV] = useState<Form>({ name: "", company: "", email: "", phone: "", startDate: new Date().toISOString().slice(0, 10), minTermMonths: cfg.settings.minTerm.months, notes: "" });
  const [pw, setPw] = useState(genPassword());
  const [sel, setSel] = useState<Selection>(defaultSelection(cfg));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await call<{ customer?: AdminCustomer; error?: string }>("/api/admin/customers", "POST", { ...v, password: pw, selection: sel });
    setBusy(false);
    if (r.ok && r.data.customer) onDone(r.data.customer); else onError(r.data.error ?? "Anlegen hat nicht geklappt.");
  };
  return (
    <div className="item">
      <h3>Neuer Kunde</h3>
      <Fields v={v} set={setV} />
      <Field label="Startpasswort (gib es dem Kunden weiter)">
        <span className="row" style={{ gap: 8 }}><input type="text" value={pw} onChange={(e) => setPw(e.target.value)} /><button type="button" className="btn ghost small" onClick={() => setPw(genPassword())}>Neu erzeugen</button></span>
      </Field>
      <details open><summary><b>Gebuchtes Paket</b></summary><div className="pt-editor" style={{ marginTop: 12 }}><SelectionForm cfg={pub} sel={sel} setSel={setSel} /></div></details>
      <div className="row" style={{ marginTop: 12 }}><button className="btn" disabled={busy} onClick={save}>Kunde anlegen</button></div>
    </div>
  );
}

function CustomerCard({ c, today, pub, onChange, onGone, say }: { c: AdminCustomer; today: string; pub: ReturnType<typeof publicConfig>; onChange: (c: AdminCustomer) => void; onGone: () => void; say: (t: string, err?: boolean) => void }) {
  const [form, setForm] = useState<Form>({ name: c.name, company: c.company, email: c.email, phone: c.phone, startDate: c.startDate, minTermMonths: c.minTermMonths, notes: c.notes });
  const [sel, setSel] = useState<Selection>(c.selection);
  const [pw, setPw] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const periodKey = today ? periodStart(c.startDate, today) : c.startDate;
  const cur = c.produced[periodKey] ?? c.produced[periodKey.slice(0, 7)] ?? { short: 0, long: 0 };
  const bookedS = c.selection.kinds.short ? c.selection.qtyShort : 0;
  const bookedL = c.selection.kinds.long ? c.selection.qtyLong : 0;

  const patch = async (body: object, ok: string) => {
    const r = await call<{ customer?: AdminCustomer; error?: string }>(`/api/admin/customers/${c.id}`, "PATCH", body);
    if (r.ok && r.data.customer) { onChange(r.data.customer); say(ok); return true; }
    say(r.data.error ?? "Speichern hat nicht geklappt.", true);
    return false;
  };
  const bump = async (kind: "short" | "long", delta: 1 | -1) => {
    const r = await call<{ customer?: AdminCustomer; error?: string }>(`/api/admin/customers/${c.id}/produced`, "POST", { kind, delta });
    if (r.ok && r.data.customer) onChange(r.data.customer); else say(r.data.error ?? "Hat nicht geklappt.", true);
  };
  const setPassword = async () => {
    if (await patch({ password: pw }, "Passwort gesetzt. Der Kunde ändert es beim nächsten Login einmal selbst.")) { setShown(pw); setPw(""); }
  };
  const remove = async () => {
    if (!confirm(`Kunde „${c.company || c.name}“ mit allen Daten endgültig löschen?`)) return;
    const r = await call(`/api/admin/customers/${c.id}`, "DELETE");
    if (r.ok) onGone(); else say("Löschen hat nicht geklappt.", true);
  };

  return (
    <details className={`item ${c.cancelRequestedOn ? "off" : ""}`}>
      <summary className="cust-sum">
        <span className="cust-name"><b>{c.company || c.name}</b><small>{c.company ? `${c.name} · ` : ""}{c.email}</small></span>
        <span className="cust-chips">
          {c.cancelRequestedOn && <em className="cust-flag">Kündigung {dateDe(c.cancelRequestedOn)}</em>}
          {c.mustChange && <em className="cust-flag soft">Startpasswort offen</em>}
        </span>
        <span className="cust-count" onClick={(e) => e.preventDefault()}>
          {(c.selection.kinds.short || cur.short > 0) && (
            <span className="cust-kind"><small>Kurz {cur.short}{bookedS ? `/${bookedS}` : ""}</small>
              <button className="mini" aria-label={`Kurzvideo abziehen bei ${c.company || c.name}`} disabled={cur.short === 0} onClick={() => bump("short", -1)}>−1</button>
              <button className="btn small" aria-label={`Kurzvideo bearbeitet bei ${c.company || c.name}`} onClick={() => bump("short", 1)}>+1</button></span>
          )}
          {(c.selection.kinds.long || cur.long > 0) && (
            <span className="cust-kind"><small>Lang {cur.long}{bookedL ? `/${bookedL}` : ""}</small>
              <button className="mini" aria-label={`Langvideo abziehen bei ${c.company || c.name}`} disabled={cur.long === 0} onClick={() => bump("long", -1)}>−1</button>
              <button className="btn small" aria-label={`Langvideo bearbeitet bei ${c.company || c.name}`} onClick={() => bump("long", 1)}>+1</button></span>
          )}
        </span>
      </summary>

      <div className="cust-body">
        <h3>Stammdaten und Vertrag</h3>
        <Fields v={form} set={setForm} />
        <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 10 }}>
          <button className="btn" onClick={() => patch({ ...form }, "Gespeichert.")}>Speichern</button>
          {c.cancelRequestedOn && <button className="btn ghost" onClick={() => patch({ cancelRequestedOn: null }, "Kündigung zurückgenommen.")}>Kündigung vom {dateDe(c.cancelRequestedOn)} zurücknehmen</button>}
        </div>
        <p className="fine">Laufende Vertragsperiode: {today ? `${dateDe(periodKey)} bis ${dateDe(dayBefore(nextPeriodStart(c.startDate, today)))}` : ""}. Änderungswünsche des Kunden gelten ab dem {today ? dateDe(nextPeriodStart(c.startDate, today)) : "nächsten Periodenbeginn"}. Kündigung durch den Kunden möglich ab {dateDe(addMonths(c.startDate, c.minTermMonths))}. Heute ist der {today ? dateDe(today) : ""}.</p>

        <h3>Passwort</h3>
        <p className="fine">{c.mustChange ? "Der Kunde hat das Startpasswort noch nicht geändert und kann es einmal selbst ändern." : "Der Kunde hat sein eigenes Passwort gesetzt. Nur du kannst es hier neu vergeben."}</p>
        <Field label="Neues Passwort (mindestens 8 Zeichen)">
          <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <input type="text" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" className="btn ghost small" onClick={() => setPw(genPassword())}>Erzeugen</button>
            <button type="button" className="btn small" disabled={pw.length < 8} onClick={setPassword}>Passwort setzen</button>
          </span>
        </Field>
        {shown && <p className="callout">Neues Passwort für den Kunden: <code>{shown}</code> (wird nur jetzt angezeigt)</p>}

        <h3>Gebuchtes Paket</h3>
        <div className="pt-editor"><SelectionForm cfg={pub} sel={sel} setSel={setSel} /></div>
        <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 10 }}>
          <button className="btn" onClick={() => patch({ selection: sel }, "Paket gespeichert.")}>Paket speichern</button>
        </div>
        {c.nextSelection && <p className="fine">Der Kunde hat ein anderes Paket ab {c.nextFrom ? dateDe(c.nextFrom) : "der nächsten Vertragsperiode"} vorgemerkt. Es wird dann automatisch zum gebuchten Paket.</p>}

        <h3>Produzierte Videos je Vertragsperiode</h3>
        <ul className="pt-history-list">
          {Object.entries(c.produced).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([m, v]) => <li key={m}><span>{m.length === 7 ? m : `${dateDe(m)} bis ${dateDe(dayBefore(nextPeriodStart(c.startDate, m)))}`}</span><b>{v.short + v.long}</b><small>{v.short} Kurz, {v.long} Lang</small></li>)}
          {Object.keys(c.produced).length === 0 && <li>Noch keine.</li>}
        </ul>

        <div className="row" style={{ marginTop: 18 }}><button className="btn ghost small" onClick={remove}>Kunde löschen</button></div>
      </div>
    </details>
  );
}
