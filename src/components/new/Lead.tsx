"use client";
import { pixelLead } from "@/components/site/MetaPixel";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CTA, INTERESTS, N, WHO, type Interest, type Who } from "@/lib/new-texts";
import { evt, newId, send } from "@/lib/track";

/** Ein Dialog für alle Buttons der Seite. Jeder Button öffnet ihn, das Paket ist vorbelegt. */
type Open = (o: { stelle: string; interest?: Interest; who?: Who }) => void;
const Ctx = createContext<Open>(() => {});
export const useLead = () => useContext(Ctx);

const F = N.form;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
type Utm = Record<(typeof UTM_KEYS)[number], string>;
const EMPTY_UTM: Utm = { utm_source: "", utm_medium: "", utm_campaign: "" };

/** UTM aus der Adresse lesen und für die Sitzung merken (sessionStorage, kein Cookie), falls der Besucher auf der Seite weiternavigiert. */
function readUtm(): Utm {
  const out = { ...EMPTY_UTM };
  try {
    const q = new URLSearchParams(location.search);
    const saved = JSON.parse(sessionStorage.getItem("nw-utm") ?? "{}");
    for (const k of UTM_KEYS) out[k] = (q.get(k) || saved[k] || "").slice(0, 100);
    if (UTM_KEYS.some((k) => q.get(k))) sessionStorage.setItem("nw-utm", JSON.stringify(out));
  } catch { /* ohne Speicher, kein Problem */ }
  return out;
}

export function LeadProvider({ children }: { children: React.ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [stelle, setStelle] = useState("");
  const [interest, setInterest] = useState<Interest>("offen");
  const [who, setWho] = useState<Who | "">("");
  const [utm, setUtm] = useState<Utm>(EMPTY_UTM);
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", link: "", message: "", consent: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const open = useCallback<Open>((o) => {
    const i = o.interest ?? "offen";
    setStelle(o.stelle);
    setInterest(i);
    setWho((cur) => o.who ?? INTERESTS.find((x) => x.id === i)?.who ?? cur);
    setUtm(readUtm());
    setError(null);
    setDone(false);
    dlg.current?.showModal();
    evt("form_open", { stelle: o.stelle, paket: i });
  }, []);

  useEffect(() => { readUtm(); }, []); // UTM schon beim Landen merken
  const close = () => dlg.current?.close();
  const set = (k: "name" | "company" | "email" | "phone" | "link" | "message" | "website") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const pickInterest = (v: Interest) => { setInterest(v); const w = INTERESTS.find((x) => x.id === v)?.who; if (w) setWho(w); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setError(F.errName);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return setError(F.errMail);
    if (!f.consent) return setError(F.errConsent);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/new/lead", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact: f, website: f.website, who, interest, link: f.link, stelle, utm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? F.error);
      // "submit" ist das Ereignis, das die Statistik als Anfrage zählt. form_submit trägt Zielgruppe, Paket und Quelle.
      send({ t: "ev", pid: newId(), k: "submit", path: location.pathname, label: "Probevideo (neue Seite)" });
      evt("form_submit", { zielgruppe: who || "offen", paket: interest, utm_source: utm.utm_source, utm_medium: utm.utm_medium, utm_campaign: utm.utm_campaign });
      pixelLead();
      setDone(true);
      setF((s) => ({ ...s, name: "", company: "", email: "", phone: "", link: "", message: "", consent: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : F.error);
    } finally {
      setBusy(false);
    }
  };

  const [pre, post] = F.consent.split(F.privacy);
  return (
    <Ctx.Provider value={open}>
      {children}
      <dialog ref={dlg} className="nw-dlg" aria-labelledby="nw-dlg-t" onClick={(e) => { if (e.target === dlg.current) close(); }}>
        <div className="nw-dlg-in">
          <button type="button" className="icon-btn nw-x" onClick={close} aria-label={F.close}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          {done ? (
            <div className="nw-ok" role="status">
              <h2 id="nw-dlg-t">{F.okTitle}</h2>
              <p>{F.ok}</p>
              <button type="button" className="btn" onClick={close}>{F.close}</button>
            </div>
          ) : (
            <form className="form nw-form" onSubmit={submit} noValidate>
              <h2 id="nw-dlg-t">{F.title}</h2>
              <p className="nw-lead">{F.lead}</p>
              <div className="field"><label htmlFor="nw-name">{F.name}</label><input id="nw-name" autoComplete="name" required value={f.name} onChange={set("name")} /></div>
              <div className="field"><label htmlFor="nw-company">{F.company} <span>{F.optional}</span></label><input id="nw-company" autoComplete="organization" value={f.company} onChange={set("company")} /></div>
              <div className="field"><label htmlFor="nw-mail">{F.mail}</label><input id="nw-mail" type="email" autoComplete="email" required value={f.email} onChange={set("email")} /></div>
              <div className="field"><label htmlFor="nw-phone">{F.phone} <span>{F.optional}</span></label><input id="nw-phone" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} /></div>
              <div className="field"><label htmlFor="nw-who">{F.who}</label>
                <select id="nw-who" value={who} onChange={(e) => setWho(e.target.value as Who | "")}>
                  <option value="">{F.whoPick}</option>
                  {WHO.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="nw-int">{F.interest}</label>
                <select id="nw-int" value={interest} onChange={(e) => pickInterest(e.target.value as Interest)}>
                  {INTERESTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="nw-link">{F.link} <span>{F.optional}</span></label><input id="nw-link" inputMode="url" autoComplete="off" value={f.link} onChange={set("link")} /></div>
              <div className="field"><label htmlFor="nw-msg">{F.message} <span>{F.optional}</span></label><textarea id="nw-msg" value={f.message} onChange={set("message")} /></div>
              {UTM_KEYS.map((k) => <input key={k} type="hidden" name={k} value={utm[k]} />)}
              <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} /></label></div>
              <label className="check">
                <input type="checkbox" checked={f.consent} onChange={(e) => setF((s) => ({ ...s, consent: e.target.checked }))} />
                <span>{pre}<a href="/datenschutz" target="_blank" rel="noopener">{F.privacy}</a>{post}</span>
              </label>
              {error && <p className="error" role="alert">{error}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? F.sending : F.submit}</button>
            </form>
          )}
        </div>
      </dialog>
    </Ctx.Provider>
  );
}

/** Button oder Link, der den Dialog öffnet und den Klick mit Stelle und Paket meldet. */
export function LeadButton({ stelle, interest, who, className = "btn", children }: { stelle: string; interest?: Interest; who?: Who; className?: string; children?: React.ReactNode }) {
  const open = useLead();
  return (
    <button type="button" className={className} onClick={() => { evt("cta_click", { stelle, paket: interest ?? "keins" }); open({ stelle, interest, who }); }}>
      {children ?? CTA}
    </button>
  );
}
