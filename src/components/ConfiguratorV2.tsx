"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import type { Catalog } from "@/lib/konfigurator.public";
import type { SelV2 } from "@/lib/pricing-v2";
import type { PublicQuote } from "@/lib/types";
import { evt, getPid, newId, send } from "@/lib/track";
import { V2, eur } from "@/lib/v2-texts";
import AgencyBox from "./AgencyBox";
import TrackLink from "./TrackLink";
import { Chip, Choice, NumberSlider, Stepper, fmt, useCountUp } from "./ui";

type Props = {
  cat: Catalog;
  initial: SelV2;
  schnell: boolean;
  /** Beschriftungen aus der Konfiguration (Weiter, Zurück, Preiseinheit, Pflichtfelder). */
  ui: { next: string; back: string; unit: string; from: string; consent: string; disclaimer: string };
};
type StepKey = "art" | "look" | "extras" | "result";
type Deltas = Record<string, number>;

const STEP_TITLES: Record<StepKey, { title: string; intro: string }> = {
  art: { title: "Was möchtest du schneiden lassen?", intro: "Wähle Art und Menge. Starten kannst du mit 7 Kurzvideos im Monat." },
  look: { title: "Wie soll es aussehen?", intro: "Sag uns, was für Material du hast, und wähle einen Look." },
  extras: { title: "Was soll dazukommen?", intro: "Schalte nur ein, was du brauchst. Der Aufpreis steht bei jedem Schalter." },
  result: { title: V2.result.heading, intro: "" },
};

/** Look aus den Schaltern ableiten, wie auf dem Server: Preset oder "mix". */
const withLook = (s: SelV2, looks: Catalog["looks"]): SelV2 => {
  const set = new Set(s.options);
  const hit = looks.find((l) => l.options.length === set.size && l.options.every((o) => set.has(o)));
  return { ...s, look: hit ? hit.id : "mix" };
};

export default function ConfiguratorV2({ cat, initial, schnell, ui }: Props) {
  const steps: StepKey[] = schnell ? ["art", "result"] : ["art", "look", "extras", "result"];
  const [sel, setSel] = useState<SelV2>(initial);
  const [stepIdx, setStepIdx] = useState(0);
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [deltas, setDeltas] = useState<Deltas>({});
  const [loading, setLoading] = useState(false);
  const [cid] = useState(newId);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pendingToggle = useRef<{ option: string; on: boolean; before: number } | null>(null);
  const viewed = useRef(new Set<string>());
  const quoteRef = useRef<PublicQuote | null>(null);
  quoteRef.current = quote;

  const step = steps[stepIdx];
  const isLast = stepIdx === steps.length - 1;
  const patch = useCallback((p: Partial<SelV2>) => setSel((s) => withLook({ ...s, ...p }, cat.looks)), [cat.looks]);

  // Preis und Aufpreise vom Server. Kurz verzögert, damit Schieben nicht jede Zahl einzeln abfragt.
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      const toggle = pendingToggle.current;
      pendingToggle.current = null;
      try {
        const res = await fetch("/api/quote2", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
          body: JSON.stringify({ selection: sel, toggle: toggle ? { ...toggle, pid: getPid() } : undefined }),
        });
        if (res.ok) { const d = await res.json(); setQuote(d.quote); setDeltas(d.deltas); }
      } catch { /* letzter Preis bleibt stehen */ }
      finally { if (!ctrl.signal.aborted) setLoading(false); }
    }, 140);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [sel]);

  // Sitzungsprotokoll wie in V1 (vorhandener Mechanismus).
  useEffect(() => {
    const timer = setTimeout(() => send({ t: "conf", cid, sel, step: step, steps: steps.slice(0, stepIdx + 1), monthly: quote?.monthly ?? null, q: window.location.search }), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, sel, stepIdx, quote]);

  // Schritt angesehen: einmal je Schritt, sobald ein Preis da ist.
  const hasPrice = quote !== null;
  useEffect(() => {
    if (!hasPrice || viewed.current.has(step)) return;
    viewed.current.add(step);
    const price = quoteRef.current?.monthly ?? 0;
    evt("konfigStepView", { step: stepIdx + 1, name: step, price });
    if (step === "result") evt("konfigResultView", { price });
  }, [hasPrice, step, stepIdx]);

  const videos = (sel.art === "long" ? 0 : sel.qtyShort) + (sel.art === "short" ? 0 : sel.qtyLong);
  const canNext = step !== "art" || videos > 0;
  const go = (i: number) => {
    setStepIdx(i);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      headingRef.current?.focus({ preventScroll: true });
    });
  };

  const toggleOption = (id: string) => {
    const on = sel.options.includes(id);
    const ex = cat.options.find((o) => o.id === id)?.exclusive;
    let next = on ? sel.options.filter((x) => x !== id) : [...sel.options, id];
    if (!on && ex) next = next.filter((x) => x === id || cat.options.find((o) => o.id === x)?.exclusive !== ex);
    pendingToggle.current = { option: id, on: !on, before: quote?.monthly ?? 0 };
    patch({ options: next });
  };

  const showAgency = (cat.flags.agenturTrigger && videos >= cat.agenturVolumenAb) || sel.types.includes("whitelabel");
  const agencyLinks = { cal: cat.links.cal, whatsapp: cat.links.whatsapp };
  const whiteLabel = sel.types.includes("whitelabel");

  const priceNode = (compact: boolean) => <PriceView quote={quote} loading={loading} ui={ui} min={cat.minMonthly} compact={compact} />;

  return (
    <div className="shell cv2">
      <header className="top">
        <div className="top-inner">
          <a className="brand logo-link" href="/" aria-label="ON-Media, zur Startseite"><Logo size={32} /><span>ON-Media</span></a>
          <span className="progress-txt" aria-live="polite">Schritt {stepIdx + 1} von {steps.length}</span>
          <ThemeToggle />
        </div>
      </header>

      <main className="layout">
        <aside className="aside" aria-label="Richtwert"><div className="price-card desk-only">{priceNode(false)}</div></aside>
        <section className="stage">
          <div className="step" key={step}>
            <h1 className="step-title" ref={headingRef} tabIndex={-1}>{STEP_TITLES[step].title}</h1>
            {STEP_TITLES[step].intro && <p className="step-intro">{STEP_TITLES[step].intro}</p>}
            {step === "art" && <ArtStep cat={cat} sel={sel} patch={patch} agency={showAgency} agencyLinks={agencyLinks} />}
            {step === "look" && <LookStep cat={cat} sel={sel} patch={patch} />}
            {step === "extras" && <ExtrasStep cat={cat} sel={sel} deltas={deltas} toggle={toggleOption} patch={patch} />}
            {step === "result" && (
              <ResultStep cat={cat} sel={sel} quote={quote} ui={ui} whiteLabel={whiteLabel} agency={showAgency} agencyLinks={agencyLinks} cid={cid} />
            )}
            <div className="nav nav-desktop">
              {stepIdx > 0 && <button type="button" className="btn ghost" onClick={() => go(stepIdx - 1)}>{ui.back}</button>}
              {!isLast && <button type="button" className="btn" disabled={!canNext} onClick={() => go(stepIdx + 1)}>{ui.next}</button>}
            </div>
          </div>
        </section>
      </main>

      <div className="bar" role="region" aria-label="Dein Richtwert">
        <div className="bar-inner">
          {stepIdx > 0 && (
            <button type="button" className="icon-btn" onClick={() => go(stepIdx - 1)} aria-label={ui.back}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          )}
          <div className="bar-price">{priceNode(true)}</div>
          {isLast ? (
            <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{V2.hero.probeBtn}</button>
          ) : (
            <button type="button" className="btn" disabled={!canNext} onClick={() => go(stepIdx + 1)}>{ui.next}</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Preis */

function PriceView({ quote, loading, ui, min, compact }: { quote: PublicQuote | null; loading: boolean; ui: Props["ui"]; min: number; compact: boolean }) {
  const target = quote?.monthly ?? null;
  const shown = useCountUp(target);
  if (!quote) return <p className="price-note">Einen Moment, wir rechnen …</p>;
  if (target === null) return <p className="price-note">{quote.empty ? "Wähle zuerst, was du möchtest." : `Ab ${eur(min)} Euro im Monat. Erhöhe die Menge, dann siehst du den Preis.`}</p>;
  const display = shown === null ? target : Number.isInteger(target) ? Math.round(shown) : Math.round(shown * 2) / 2;
  return (
    <div data-loading={loading}>
      <div className="price-main">
        <span>{ui.from}</span>
        <span key={target} className="price-num pulse">{fmt(display)}</span>
        <span className={compact ? "unit" : undefined}>{ui.unit}</span>
      </div>
      {!compact && quote.perVideo !== null && <p className="price-sub">{fmt(quote.perVideo)} Euro pro Video</p>}
      {!compact && <p className="price-hint">{ui.disclaimer}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- Schritt 1 */

function ArtStep({ cat, sel, patch, agency, agencyLinks }: { cat: Catalog; sel: SelV2; patch: (p: Partial<SelV2>) => void; agency: boolean; agencyLinks: { cal: string; whatsapp: string } }) {
  const q = cat.quantity;
  const arts: { id: SelV2["art"]; label: string }[] = [{ id: "short", label: "Kurzvideos" }, { id: "long", label: "Langvideos" }, { id: "both", label: "Beides" }];
  const toggleType = (id: string) => {
    const on = sel.types.includes(id);
    if (!on && id === "whitelabel") evt("whiteLabelSelect", { ort: "schritt1" });
    patch({ types: on ? sel.types.filter((t) => t !== id) : [...sel.types, id] });
  };
  return (
    <>
      <div className="cards3" role="radiogroup" aria-label="Art der Videos">
        {arts.map((a) => <Choice key={a.id} mode="radio" label={a.label} checked={sel.art === a.id} onChange={() => patch({ art: a.id })} />)}
      </div>
      {sel.art !== "long" && (
        <NumberSlider label="Kurzvideos pro Monat" value={sel.qtyShort} min={q.short.min} max={q.short.max} step={1} presets={q.short.presets} unit=" Stück" onChange={(v) => patch({ qtyShort: v })} />
      )}
      {sel.art !== "short" && (
        <div className="grp">
          <h2>Langvideos pro Monat</h2>
          <Stepper label="Anzahl Langvideos" value={sel.qtyLong} min={q.long.min} max={q.long.max} onChange={(v) => patch({ qtyLong: v })} />
          <NumberSlider label="Länge je Langvideo" value={sel.longMinutes} min={q.longMinutes.min} max={q.longMinutes.max} step={q.longMinutes.step} presets={q.longMinutes.presets} unit=" Min" onChange={(v) => patch({ longMinutes: v })} />
        </div>
      )}
      <div className="grp">
        <h2>Wofür nutzt du die Videos?</h2>
        <p className="group-info">Mehrfachauswahl möglich.</p>
        <div className="sw-list">
          {cat.nutzung.map((n) => <Choice key={n.id} label={n.label} checked={sel.types.includes(n.id)} onChange={() => toggleType(n.id)} />)}
        </div>
      </div>
      {agency && <AgencyBox ort="schritt1" links={agencyLinks}><p className="or">{V2.agency.or}</p></AgencyBox>}
    </>
  );
}

/* ---------------------------------------------------------------- Schritt 2 */

function LookStep({ cat, sel, patch }: { cat: Catalog; sel: SelV2; patch: (p: Partial<SelV2>) => void }) {
  const lookIds = useMemo(() => new Set(cat.looks.flatMap((l) => l.options)), [cat.looks]);
  const pickLook = (id: string) => {
    const look = cat.looks.find((l) => l.id === id)!;
    const keep = sel.options.filter((o) => !lookIds.has(o));
    evt("konfigPresetSelect", { look: id });
    patch({ options: [...keep, ...look.options.filter((o) => cat.options.some((x) => x.id === o))] });
  };
  return (
    <>
      <div className="grp" style={{ marginTop: 6 }}>
        <h2>Dein Material</h2>
        <div className="cards3" role="radiogroup" aria-label="Material">
          {cat.material.map((m) => <Choice key={m.id} mode="radio" label={m.label} info={m.info} checked={sel.material === m.id} onChange={() => patch({ material: m.id })} />)}
        </div>
      </div>
      <div className="grp">
        <h2>Dein Look</h2>
        <div className="cards3" role="radiogroup" aria-label="Look">
          {cat.looks.map((l) => (
            <Choice key={l.id} mode="radio" label={l.label} info={l.info} checked={sel.look === l.id} onChange={() => pickLook(l.id)}>
              <span className="example-ph">Beispielclip folgt</span>
            </Choice>
          ))}
        </div>
        {sel.look === "mix" && <p className="group-info">Eigener Mix: Du hast Schalter selbst geändert.</p>}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Schritt 3 */

function ExtrasStep({ cat, sel, deltas, toggle, patch }: { cat: Catalog; sel: SelV2; deltas: Deltas; toggle: (id: string) => void; patch: (p: Partial<SelV2>) => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const plus = (id: string, on: boolean) => (on ? "dabei" : deltas[id] === undefined ? "" : deltas[id] > 0 ? `+${eur(deltas[id])} €` : "ohne Aufpreis");
  const row = (o: Catalog["options"][number]) => {
    const on = sel.options.includes(o.id);
    return (
      <div key={o.id}>
        <button type="button" role="switch" aria-checked={on} className="sw-row" onClick={() => toggle(o.id)}>
          <span><b>{o.label}</b><small>{o.info}</small></span>
          <span className="plus">{plus(o.id, on)}</span>
        </button>
        {o.id === "publish" && on && (
          <div className="chips" style={{ marginTop: 8 }} aria-label="Plattformen">
            {cat.platforms.map((p) => <Chip key={p.id} label={p.label} on={sel.platforms.includes(p.id)} onClick={() => patch({ platforms: sel.platforms.includes(p.id) ? sel.platforms.filter((x) => x !== p.id) : [...sel.platforms, p.id] })} />)}
          </div>
        )}
      </div>
    );
  };
  return (
    <>
      {cat.groups.map((g) => {
        const all = cat.options.filter((o) => o.group === g.id);
        if (!all.length) return null;
        const main = all.filter((o, i) => !o.more && i < 4);
        const rest = all.filter((o) => !main.includes(o));
        // Eingeschaltete Schalter bleiben sichtbar, auch wenn sie sonst unter "Mehr" lägen.
        const shownRest = open[g.id] ? rest : rest.filter((o) => sel.options.includes(o.id));
        return (
          <div className="grp" key={g.id}>
            <h2>{g.label}</h2>
            <div className="sw-list">{[...main, ...shownRest].map(row)}</div>
            {rest.length > 0 && !open[g.id] && rest.some((o) => !sel.options.includes(o.id)) && (
              <button type="button" className="more-btn" onClick={() => setOpen((s) => ({ ...s, [g.id]: true }))}>Mehr</button>
            )}
          </div>
        );
      })}
    </>
  );
}

/* ---------------------------------------------------------------- Schritt 4 */

function summaryLines(cat: Catalog, sel: SelV2): string[] {
  const out: string[] = [];
  const parts: string[] = [];
  if (sel.art !== "long") parts.push(`${sel.qtyShort} Kurzvideos`);
  if (sel.art !== "short") parts.push(`${sel.qtyLong} Langvideo${sel.qtyLong === 1 ? "" : "s"} je ${sel.longMinutes} Minuten`);
  out.push(`${parts.join(" und ")} pro Monat`);
  const mat = cat.material.find((m) => m.id === sel.material)?.label;
  const look = sel.look === "mix" ? "Eigener Mix" : cat.looks.find((l) => l.id === sel.look)?.label;
  out.push(`Material: ${mat}, Look: ${look}`);
  const names = sel.options.map((id) => cat.options.find((o) => o.id === id)?.label).filter(Boolean) as string[];
  if (names.length) out.push(`Extras: ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` und ${names.length - 3} weitere` : ""}`);
  const nutz = sel.types.map((id) => cat.nutzung.find((n) => n.id === id)?.label).filter(Boolean);
  if (nutz.length) out.push(`Nutzung: ${nutz.join(", ")}`);
  return out.slice(0, 4);
}

function ResultStep({ cat, sel, quote, ui, whiteLabel, agency, agencyLinks, cid }: { cat: Catalog; sel: SelV2; quote: PublicQuote | null; ui: Props["ui"]; whiteLabel: boolean; agency: boolean; agencyLinks: { cal: string; whatsapp: string }; cid: string }) {
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", message: "", profile: "", consent: false, website: "" });
  const [direct, setDirect] = useState(false);
  const [showProbe, setShowProbe] = useState(!whiteLabel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = useCountUp(quote?.monthly ?? null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (trial: boolean) => async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/request2", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selection: sel, trial, website: form.website, profile: form.profile, source: window.location.search, contact: { name: form.name, company: form.company, email: form.email, phone: form.phone, message: form.message, consent: form.consent } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Das hat nicht geklappt. Bitte versuch es noch einmal.");
      evt(trial ? "probeSubmitSuccess" : "directSubmitSuccess", {});
      send({ t: "conf", cid, sel, step: "result", steps: ["result"], monthly: quote?.monthly ?? null, submitted: true, q: window.location.search });
      window.location.href = trial ? "/danke?probe=1&v=2" : "/danke?v=2";
    } catch (err) {
      evt(trial ? "probeSubmitError" : "directSubmitError", {});
      setError(err instanceof Error ? err.message : "Das hat nicht geklappt. Bitte versuch es noch einmal.");
      setBusy(false);
    }
  };

  const fields = (trialForm: boolean) => (
    <>
      <div className="field"><label htmlFor={`f-name-${trialForm}`}>Name</label><input id={`f-name-${trialForm}`} autoComplete="name" required value={form.name} onChange={set("name")} /></div>
      <div className="field"><label htmlFor={`f-mail-${trialForm}`}>E-Mail</label><input id={`f-mail-${trialForm}`} type="email" autoComplete="email" required value={form.email} onChange={set("email")} /></div>
      {trialForm ? (
        <div className="field"><label htmlFor="f-profile">Link zu deinem Profil oder Kanal <span>(optional)</span></label><input id="f-profile" inputMode="url" autoComplete="url" value={form.profile} onChange={set("profile")} /></div>
      ) : (
        <>
          <div className="field"><label htmlFor="f-company">Firma <span>(optional)</span></label><input id="f-company" autoComplete="organization" value={form.company} onChange={set("company")} /></div>
          <div className="field"><label htmlFor="f-phone">Telefon <span>(optional)</span></label><input id="f-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} /></div>
          <div className="field"><label htmlFor="f-msg">Nachricht <span>(optional)</span></label><textarea id="f-msg" value={form.message} onChange={set("message")} /></div>
        </>
      )}
      <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label></div>
      <label className="check">
        <input type="checkbox" checked={form.consent} onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))} />
        <span>{ui.consent.split("Datenschutzerklärung")[0]}<a href="/datenschutz" target="_blank">Datenschutzerklärung</a>{ui.consent.split("Datenschutzerklärung")[1] ?? "."}</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );

  if (!quote) return <p className="step-intro">Einen Moment, wir rechnen …</p>;
  if (quote.monthly === null) return <p className="callout warn">Ab {eur(cat.minMonthly)} Euro im Monat. Geh einen Schritt zurück und erhöhe die Menge.</p>;

  const probeBtnLabel = V2.result.probeBtn;
  const links = (
    <div className={`alt-row${whiteLabel ? " equal" : ""}`}>
      {whiteLabel && <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); setShowProbe(true); requestAnimationFrame(() => document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}>{probeBtnLabel}</button>}
      {!whiteLabel && <button type="button" className="btn ghost" aria-expanded={direct} onClick={() => setDirect((d) => !d)}>Direkt anfragen</button>}
      <TrackLink className="btn ghost" href={agencyLinks.cal} newTab name="calClick" data={{ ort: "ergebnis" }}>15 Min Gespräch</TrackLink>
      <TrackLink className="btn ghost" href={cat.links.whatsapp} newTab name="whatsappClick" data={{ ort: "ergebnis" }}>WhatsApp</TrackLink>
    </div>
  );

  return (
    <>
      <div className="summary-total">{ui.from} {fmt(total === null ? 0 : Math.round(total))} {ui.unit.split(" ")[0]}</div>
      <p className="group-info" style={{ margin: 0 }}>{ui.unit.replace(/^Euro /, "")}, netto{quote.perVideo !== null ? `, ${fmt(quote.perVideo)} Euro pro Video` : ""}</p>
      <p className="price-hint" style={{ fontSize: 15 }}>{ui.disclaimer}</p>
      <ul className="res-lines">{summaryLines(cat, sel).map((l) => <li key={l}>{l}</li>)}</ul>
      <p className="callout">{V2.result.sentence}</p>

      {agency && <AgencyBox ort="ergebnis" links={agencyLinks}><p className="or">{V2.agency.or}</p></AgencyBox>}
      {whiteLabel && links}

      {showProbe && (
        <form className="probe-form" id="probe-form" onSubmit={submit(true)} noValidate>
          {fields(true)}
          <button type="submit" className="btn" disabled={busy} onClick={() => evt("probeClick", { ort: "ergebnis" })}>{busy ? "Wird gesendet …" : probeBtnLabel}</button>
        </form>
      )}
      {!whiteLabel && links}
      {direct && !whiteLabel && (
        <form className="probe-form" id="anfrage" onSubmit={submit(false)} noValidate>
          <h3>Direkt anfragen</h3>
          {fields(false)}
          <button type="submit" className="btn" disabled={busy}>{busy ? "Wird gesendet …" : "Anfrage senden"}</button>
        </form>
      )}
      {quote.minTermMonths ? <p className="group-info" style={{ marginTop: 14 }}>Mindestlaufzeit {quote.minTermMonths} Monate.</p> : null}
    </>
  );
}
