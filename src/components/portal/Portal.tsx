"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicConfig } from "@/lib/sanitize";
import type { PublicQuote, Selection } from "@/lib/types";
import type { CustomerView } from "@/lib/customers";
import { dayBefore, nextPeriodStart } from "@/lib/contract-dates";
import SelectionForm from "./SelectionForm";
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

type Next = { quote: PublicQuote; sel: Selection; from: string } | null;
type Props = {
  L: L; cfg: PublicConfig; customer: CustomerView; period: { key: string; start: string; end: string; next: string }; earliest: string; mayCancel: boolean;
  plan: PublicQuote; planSel: Selection; next: Next;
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

export function PortalDashboard({ L, cfg, customer: c, period, earliest, mayCancel, plan, planSel, next }: Props) {
  const router = useRouter();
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

      <div className="pt-grid">
        <section className="nle-panel pt-card">
          <Title>{L.pMonthTitle} · {date(period.start)} bis {date(period.end)}</Title>
          <div className="pt-body">
            {planSel.kinds.short || cur.short > 0 ? <Bar label={L.pShort} done={cur.short} booked={planSel.kinds.short ? planSel.qtyShort : 0} L={L} /> : null}
            {planSel.kinds.long || cur.long > 0 ? <Bar label={L.pLong} done={cur.long} booked={planSel.kinds.long ? planSel.qtyLong : 0} L={L} /> : null}
            {past.length > 0 && (
              <div className="pt-history">
                <h3>{L.pHistory}</h3>
                <ul>{past.map(([m, v]) => <li key={m}><span>{periodLabel(m, c.startDate)}</span><b>{v.short + v.long}</b><small>{[v.short ? `${v.short} ${L.pShort}` : "", v.long ? `${v.long} ${L.pLong}` : ""].filter(Boolean).join(", ")}</small></li>)}</ul>
              </div>
            )}
          </div>
        </section>

        <section className="nle-panel pt-card">
          <Title>{L.pPlanTitle}</Title>
          <div className="pt-body">
            <Lines q={plan} L={L} />
            <p className="fine">{L.pNetto}</p>
          </div>
        </section>

        <section className="nle-panel pt-card pt-wide">
          <Title>{L.pNextTitle}</Title>
          <div className="pt-body">
            {!edit && (
              <>
                {!next && <p>{f(L.pNextText, { date: date(period.next) })}</p>}
                {next ? (
                  <>
                    <p><b>{f(L.pNextActive, { date: date(next.from) })}</b></p>
                    <Lines q={next.quote} L={L} />
                  </>
                ) : null}
                {err && <p className="error" role="alert">{err}</p>}
                <div className="cta-row">
                  <button className="btn" onClick={() => setEdit(true)}>{L.pNextEdit}</button>
                  {next && <button className="btn ghost" disabled={busy} onClick={() => act("/api/portal/next", { selection: null })}>{L.pNextUndo}</button>}
                </div>
              </>
            )}
            {edit && <PlanEditor L={L} cfg={cfg} initial={next?.sel ?? planSel} onClose={() => setEdit(false)} />}
          </div>
        </section>

        <section className="nle-panel pt-card pt-wide">
          <Title>{L.pContractTitle}</Title>
          <div className="pt-body">
            <dl className="pt-facts">
              <div><dt>{L.pStart}</dt><dd>{date(c.startDate)}</dd></div>
              <div><dt>{L.pTermEnd}</dt><dd>{c.minTermMonths} {c.minTermMonths === 1 ? "Monat" : "Monate"}</dd></div>
              <div><dt>{L.pCancelFrom}</dt><dd>{date(earliest)}</dd></div>
            </dl>
            {cancelled ? (
              <p className="callout">{f(L.pCancelDone, { date: date(c.cancelRequestedOn!) })}</p>
            ) : (
              <>
                <p>{mayCancel ? L.pCancelOpen : f(L.pCancelWait, { date: date(earliest) })}</p>
                {err && !edit && <p className="error" role="alert">{err}</p>}
                <button className="btn ghost" disabled={!mayCancel || busy} onClick={() => confirm(L.pCancelConfirm) && act("/api/portal/cancel")}>{L.pCancelBtn}</button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
