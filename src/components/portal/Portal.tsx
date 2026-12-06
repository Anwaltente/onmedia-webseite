"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicConfig } from "@/lib/sanitize";
import type { PublicQuote, Selection } from "@/lib/types";
import type { CustomerView } from "@/lib/customers";
import { dayBefore, nextPeriodStart } from "@/lib/contract-dates";
import SelectionForm from "./SelectionForm";
import Board, { VideoDialog, de as deDate } from "./Board";
import SubmitForm, { toValues, type FormValues } from "./SubmitForm";
import type { VideoView, VideoStatus } from "@/lib/videos";
import type { Provider } from "@/lib/portal-settings";
import type { Terms } from "@/lib/site";
import { fmt } from "@/components/ui";

type L = Record<string, string>;
const f = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });
/** Beschriftung einer Periode: neue Einträge heißen nach dem Beginn ("2026-11-30"), ältere nach dem Monat ("2026-11"). */
const periodLabel = (key: string, startDate: string) => (key.length === 7 ? monthName(key) : `${date(key)} bis ${date(dayBefore(nextPeriodStart(startDate, key)))}`);

async function post(url: string, body?: unknown): Promise<{ ok: boolean; data: any }> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

const Title = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{children}</span>{right}</div>
);

/* ---------------------------------------------------------------- Anmeldung */

export function PortalLogin({ L }: { L: L }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await post("/api/portal/login", { email, password: pw });
    if (r.ok) router.refresh(); else { setErr(r.data.error ?? "Das hat nicht geklappt."); setBusy(false); }
  };
  return (
    <div className="nle-panel pt-narrow">
      <Title>{L.pTitle}</Title>
      <form className="pt-form" onSubmit={submit}>
        <h1>{L.pTitle}</h1>
        <p>{L.pLoginIntro}</p>
        <div className="field"><label htmlFor="p-mail">{L.pEmail}</label><input id="p-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="p-pw">{L.pPassword}</label><input id="p-pw" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? L.pLoginBusy : L.pLoginBtn}</button>
        <p className="fine">{L.pNoAccess}</p>
      </form>
    </div>
  );
}

export function PortalPassword({ L }: { L: L }) {
  const router = useRouter();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a !== b) return setErr(L.pPwMismatch);
    setBusy(true); setErr(null);
    const r = await post("/api/portal/password", { password: a });
    if (r.ok) router.refresh(); else { setErr(r.data.error ?? "Das hat nicht geklappt."); setBusy(false); }
  };
  return (
    <div className="nle-panel pt-narrow">
      <Title>{L.pTitle}</Title>
      <form className="pt-form" onSubmit={submit}>
        <h1>{L.pPwTitle}</h1>
        <p>{L.pPwText}</p>
        <div className="field"><label htmlFor="p-a">{L.pPwNew}</label><input id="p-a" type="password" autoComplete="new-password" minLength={10} required value={a} onChange={(e) => setA(e.target.value)} /></div>
        <div className="field"><label htmlFor="p-b">{L.pPwRepeat}</label><input id="p-b" type="password" autoComplete="new-password" minLength={10} required value={b} onChange={(e) => setB(e.target.value)} /></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{L.pPwSave}</button>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------- Übersicht */

type Change = { status: "pending" | "approved" | "rejected"; validFrom: string; note?: string; quote: PublicQuote; sel: Selection; late?: boolean } | null;
type Props = {
  L: L; cfg: PublicConfig; customer: CustomerView; period: { key: string; start: string; end: string; next: string }; earliest: string; mayCancel: boolean;
  plan: PublicQuote; planSel: Selection; change: Change; settings: { providers: Provider[]; required: Record<string, boolean> }; terms: Terms;
};

function PlanEditor({ L, cfg, initial, onClose }: { L: L; cfg: PublicConfig; initial: Selection; onClose: () => void }) {
  const router = useRouter();
  const [sel, setSel] = useState(initial);
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const hasKind = sel.kinds.short || sel.kinds.long;
  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selection: sel }), signal: ctl.signal });
        if (res.ok) setQuote(await res.json());
      } catch { /* Abbruch, die alte Zahl bleibt */ }
    }, 160);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [sel]);
  const save = async () => {
    setBusy(true); setErr(null);
    const r = await post("/api/portal/next", { selection: sel });
    if (r.ok) { router.refresh(); onClose(); } else { setErr(r.data.error ?? "Das hat nicht geklappt."); setBusy(false); }
  };
  return (
    <div className="pt-editor">
      <SelectionForm cfg={cfg} sel={sel} setSel={setSel} />
      <div className="pt-editor-bar">
        <p className="pt-price">{quote?.monthly != null ? f(L.pNextPrice, { amount: fmt(quote.monthly) }) : quote?.hint ?? "…"}</p>
        {err && <p className="error" role="alert">{err}</p>}
        <div className="cta-row">
          <button className="btn" disabled={busy || !hasKind || quote?.monthly == null} onClick={save}>{L.pNextSave}</button>
          <button className="btn ghost" onClick={onClose}>{L.pNextCancel}</button>
        </div>
      </div>
    </div>
  );
}

function Lines({ q, L }: { q: PublicQuote; L: L }) {
  if (q.hint || q.monthly == null) return <p className="fine">{L.pNoPrice}</p>;
  return (
    <ul className="pt-lines">
      {q.lines.map((l) => <li key={l.key}><span>{l.label}{l.detail ? <small>{l.detail}</small> : null}</span><b>{fmt(l.amount)} €</b></li>)}
      <li className="total"><span>{L.pPerMonth}</span><b>{fmt(q.monthly)} €</b></li>
    </ul>
  );
}

function Bar({ label, done, booked, L }: { label: string; done: number; booked: number; L: L }) {
  const pct = booked > 0 ? Math.min(100, (done / booked) * 100) : 0;
  return (
    <div className="pt-bar">
      <div className="pt-bar-head"><b>{label}</b><span>{booked > 0 ? <><b>{done}</b> {L.pOf} {booked}{done > booked ? ` (+${done - booked} ${L.pExtra})` : ""}</> : <><b>{done}</b> · {L.pNoneBooked}</>}</span></div>
      <div className="pt-track" role="progressbar" aria-valuemin={0} aria-valuemax={booked} aria-valuenow={Math.min(done, booked)} aria-label={label}><i style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

type Tab = "overview" | "videos" | "docs" | "plan" | "account";
type Queue = { used: number; limit: number; free: boolean; nextFree: string | null };
type DocRow = { id: string; title: string; description: string; version: number };

export function PortalDashboard({ L, cfg, customer: c, period, earliest, mayCancel, plan, planSel, change, settings, terms }: Props) {
  const router = useRouter();
  const t = c.tiles;
  const bedarf = c.billing === "bedarf";
  const tabs = ([["overview", L.nvOverview, t.overview], ["videos", L.nvVideos, t.board || c.submission], ["docs", L.nvDocs, t.documents], ["plan", L.nvPlan, t.config], ["account", L.nvAccount, true]] as [Tab, string, boolean][]).filter((x) => x[2]);
  const [tab, setTab] = useState<Tab>(tabs[0][0]);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cur = c.produced[period.key] ?? c.produced[period.key.slice(0, 7)] ?? { short: 0, long: 0 };
  const past = Object.entries(c.produced).filter(([m]) => m < period.key && m !== period.key.slice(0, 7)).sort((x, y) => y[0].localeCompare(x[0])).slice(0, 6);
  const act = async (url: string, body?: unknown) => {
    setBusy(true); setErr(null);
    const r = await post(url, body);
    setBusy(false);
    if (r.ok) router.refresh(); else setErr(r.data.error ?? "Das hat nicht geklappt.");
  };
  const logout = async () => { await post("/api/portal/logout"); router.refresh(); };
  const cancelled = Boolean(c.cancelRequestedOn);

  /* Videos */
  const [videos, setVideos] = useState<VideoView[] | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [open, setOpen] = useState<VideoView | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [prefill, setPrefill] = useState<Partial<FormValues> | undefined>();
  const [thanks, setThanks] = useState<string | null>(null);
  const loadVideos = () => fetch("/api/portal/videos").then((r) => r.json()).then((d) => { setVideos(d.videos ?? []); setQueue(d.queue ?? null); }).catch(() => setVideos([]));
  useEffect(() => { loadVideos(); }, []);
  const openCount = (videos ?? []).filter((v) => v.status !== "done").length;

  /* Dokumente */
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  useEffect(() => { if (t.documents) fetch("/api/portal/docs").then((r) => r.json()).then((d) => setDocs(d.docs ?? [])).catch(() => setDocs([])); }, [t.documents]);
  const download = async (id: string) => { const r = await post(`/api/portal/docs/${id}/link`); if (r.ok) window.location.href = r.data.url; else setErr(r.data.error ?? "Das hat nicht geklappt."); };

  /* Konto */
  const [company, setCompany] = useState(c.company);
  const [notify, setNotify] = useState(c.notifyEmail);
  const [savedAcc, setSavedAcc] = useState(false);
  const saveAccount = async () => { const r = await post("/api/portal/account", { company, notifyEmail: notify }); if (r.ok) { setSavedAcc(true); router.refresh(); setTimeout(() => setSavedAcc(false), 2000); } };

  const extraPrice = plan.perVideo;
  const overBooked = (planSel.kinds.short && cur.short > planSel.qtyShort) || (planSel.kinds.long && cur.long > planSel.qtyLong);

  return (
    <div className="pt">
      <div className="pt-head">
        <div>
          <h1>{f(L.pHello, { name: c.name })}</h1>
          <p className="pt-sub">{c.company || c.email}</p>
        </div>
        <div className="pt-head-r">
          <span className="pt-chip" data-warn={cancelled}>{cancelled ? L.pStatusCancel : L.pStatusActive}</span>
          <button className="btn ghost small" onClick={logout}>{L.pLogout}</button>
        </div>
      </div>

      <nav className="pt-tabs" role="tablist" aria-label={L.pTitle}>
        {tabs.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}{id === "videos" && openCount > 0 ? <b>{openCount}</b> : null}</button>)}
      </nav>

      {tab === "overview" && (
        <div className="pt-grid">
          <section className="nle-panel pt-card">
            <Title>{bedarf ? L.pMonthBedarf : L.pMonthTitle} · {deDate(period.start)} bis {deDate(period.end)}</Title>
            <div className="pt-body">
              {bedarf ? (
                // Nach Bedarf: kein Kontingent, der Zähler ist nur eine Übersicht für die Abrechnung
                <>
                  <div className="pt-bar"><div className="pt-bar-head"><b>{L.pShort}</b><span><b>{cur.short}</b> {L.pBedarfCount}</span></div></div>
                  <div className="pt-bar"><div className="pt-bar-head"><b>{L.pLong}</b><span><b>{cur.long}</b> {L.pBedarfCount}</span></div></div>
                </>
              ) : (
                <>
                  {planSel.kinds.short || cur.short > 0 ? <Bar label={L.pShort} done={cur.short} booked={planSel.kinds.short ? planSel.qtyShort : 0} L={L} /> : null}
                  {planSel.kinds.long || cur.long > 0 ? <Bar label={L.pLong} done={cur.long} booked={planSel.kinds.long ? planSel.qtyLong : 0} L={L} /> : null}
                </>
              )}
              {!bedarf && overBooked && extraPrice != null && <p className="callout">{f(L.pExtraNote, { amount: fmt(extraPrice) })}</p>}
              {c.submission && queue && <p className="fine">{f(L.pSlots, { used: queue.used, limit: queue.limit })}</p>}
              {past.length > 0 && (
                <div className="pt-history">
                  <h3>{L.pHistory}</h3>
                  <ul>{past.map(([m, v]) => <li key={m}><span>{m.length === 7 ? new Date(`${m}-01T12:00:00Z`).toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }) : `${deDate(m)} bis ${deDate(dayBefore(nextPeriodStart(c.startDate, m)))}`}</span><b>{v.short + v.long}</b><small>{[v.short ? `${v.short} ${L.pShort}` : "", v.long ? `${v.long} ${L.pLong}` : ""].filter(Boolean).join(", ")}</small></li>)}</ul>
                </div>
              )}
            </div>
          </section>
          <section className="nle-panel pt-card">
            <Title>{L.pPlanTitle}</Title>
            <div className="pt-body"><Lines q={plan} L={L} /><p className="fine">{L.pNetto}</p></div>
          </section>
        </div>
      )}

      {tab === "videos" && (
        <div className="pt-videos">
          {c.submission && (
            <div className="pt-videos-bar">
              {!submitting && (
                <>
                  <button className="btn" disabled={queue ? !queue.free : false} onClick={() => { setPrefill(undefined); setThanks(null); setSubmitting(true); }}>{L.bSubmitNew}</button>
                  {queue && <span className="fine">{f(L.pSlots, { used: queue.used, limit: queue.limit })}</span>}
                  {queue && !queue.free && <span className="callout warn">{queue.nextFree ? f(L.bFullEta, { date: deDate(queue.nextFree) }) : L.bFull}</span>}
                </>
              )}
            </div>
          )}
          {!c.submission && <p className="callout">{L.bNoSubmit}</p>}
          {thanks && <p className="callout" role="status">{f(L.sThanks, { date: deDate(thanks) })}</p>}
          {submitting && (
            <section className="nle-panel pt-card">
              <Title>{L.sTitle}</Title>
              <div className="pt-body">
                <SubmitForm L={L} customer={c} providers={settings.providers} required={settings.required} terms={terms} initial={prefill} onDone={(eta) => { setSubmitting(false); setThanks(eta); loadVideos(); }} />
                <button className="btn ghost small" onClick={() => setSubmitting(false)}>{L.pNextCancel}</button>
              </div>
            </section>
          )}
          {t.board && !submitting && (videos === null ? <p className="fine">…</p> : <Board videos={videos} mode="customer" archiveBefore={period.start} L={L} onOpen={setOpen} />)}
          {open && <VideoDialog v={open} mode="customer" L={L} onClose={() => setOpen(null)} onChanged={loadVideos} onDuplicate={c.submission && queue?.free !== false ? (v) => { setPrefill(toValues(v)); setThanks(null); setSubmitting(true); } : undefined} />}
        </div>
      )}

      {tab === "docs" && (
        <section className="nle-panel pt-card">
          <Title>{L.dTitle}</Title>
          <div className="pt-body">
            {docs === null ? <p className="fine">…</p> : docs.length === 0 ? <p>{L.dEmpty}</p> : (
              <ul className="pt-docs">{docs.map((d) => <li key={d.id}><span><b>{d.title}</b>{d.description ? <small>{d.description}</small> : null}<small>{f(L.dVersion, { n: d.version })}</small></span><button className="btn small" onClick={() => download(d.id)}>{L.dDownload}</button></li>)}</ul>
            )}
            {err && <p className="error" role="alert">{err}</p>}
          </div>
        </section>
      )}

      {tab === "plan" && (
        <div className="pt-grid">
          {bedarf ? (
            <section className="nle-panel pt-card pt-wide">
              <Title>{L.pNextTitle}</Title>
              <div className="pt-body"><p>{L.pBedarfNote}</p></div>
            </section>
          ) : (
          <section className="nle-panel pt-card pt-wide">
            <Title>{L.pNextTitle}</Title>
            <div className="pt-body">
              {!edit && (
                <>
                  {change ? (
                    <>
                      <p className="pt-status" data-s={change.status}><b>{change.status === "pending" ? f(L.pChangeStatus, { date: deDate(change.validFrom) }) : change.status === "approved" ? f(L.pChangeOk, { date: deDate(change.validFrom) }) : L.pChangeNo}</b>{change.note ? ` ${change.note}` : ""}</p>
                      {change.status !== "rejected" && <Lines q={change.quote} L={L} />}
                    </>
                  ) : <p>{f(L.pNextText, { date: deDate(period.next) })}</p>}
                  {err && <p className="error" role="alert">{err}</p>}
                  <div className="cta-row">
                    <button className="btn" onClick={() => setEdit(true)}>{L.pNextEdit}</button>
                    {change && <button className="btn ghost" disabled={busy} onClick={() => act("/api/portal/next", { selection: null })}>{L.pNextUndo}</button>}
                  </div>
                </>
              )}
              {edit && <PlanEditor L={L} cfg={cfg} initial={change?.sel ?? planSel} onClose={() => setEdit(false)} />}
            </div>
          </section>
          )}
          <section className="nle-panel pt-card pt-wide">
            <Title>{L.pContractTitle}</Title>
            <div className="pt-body">
              <dl className="pt-facts">
                <div><dt>{L.pStart}</dt><dd>{deDate(c.startDate)}</dd></div>
                {c.minTermMonths > 0 && <div><dt>{L.pTermEnd}</dt><dd>{c.minTermMonths} {c.minTermMonths === 1 ? "Monat" : "Monate"}</dd></div>}
                {c.minTermMonths > 0 && <div><dt>{L.pCancelFrom}</dt><dd>{deDate(earliest)}</dd></div>}
              </dl>
              {cancelled ? (
                <p className="callout">{f(L.pCancelDone, { date: deDate(c.cancelRequestedOn!) })}</p>
              ) : (
                <>
                  <p>{mayCancel ? L.pCancelOpen : f(L.pCancelWait, { date: deDate(earliest) })}</p>
                  {err && !edit && <p className="error" role="alert">{err}</p>}
                  <button className="btn ghost" disabled={!mayCancel || busy} onClick={() => confirm(L.pCancelConfirm) && act("/api/portal/cancel")}>{L.pCancelBtn}</button>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === "account" && (
        <section className="nle-panel pt-card pt-narrow-card">
          <Title>{L.aTitle}</Title>
          <div className="pt-body">
            <p className="fine">{L.aMail}: <b>{c.email}</b></p>
            <div className="field"><label htmlFor="ac-company">{L.aCompany}</label><input id="ac-company" maxLength={120} value={company} onChange={(e) => setCompany(e.target.value)} /></div>
            <label className="check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /><span>{L.aNotify}</span></label>
            <div className="cta-row"><button className="btn" onClick={saveAccount}>{savedAcc ? L.aSaved : L.aSave}</button></div>
            <p className="fine">{L.aPwNote}</p>
          </div>
        </section>
      )}
    </div>
  );
}
