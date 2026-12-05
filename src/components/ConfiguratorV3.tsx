"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import type { Catalog } from "@/lib/konfigurator.public";
import type { SelV3 } from "@/lib/pricing-v3";
import type { PublicQuote } from "@/lib/types";
import { evt, getPid, newId, send } from "@/lib/track";
import { V2, eur } from "@/lib/v2-texts";
import AgencyBox from "./AgencyBox";
import TrackLink from "./TrackLink";
import { Chip, NumberSlider, Stepper, fmt, useCountUp } from "./ui";

type Props = {
  cat: Catalog;
  initial: SelV3;
  /** Beschriftungen aus der Konfiguration (Weiter, Zurück, Preiseinheit, Pflichtfelder). */
  ui: { next: string; back: string; unit: string; from: string; consent: string; disclaimer: string };
};
type StepKey = "who" | "where" | "cut" | "text" | "sound" | "image" | "delivery" | "result";
const STEPS: StepKey[] = ["who", "where", "cut", "text", "sound", "image", "delivery", "result"];
type Deltas = Record<string, number>;
type Units = Record<string, { short: number; long: number }>;
type Links = { cal: string; whatsapp: string };

const TITLES: Record<StepKey, [string, string]> = {
  who: ["Für wen schneiden wir?", "Eine kurze Frage vorweg, damit wir dir die richtigen Fragen stellen."],
  where: ["Wo soll dein Video laufen?", "Wähle alles aus, was für dich passt. Daraus ergibt sich, ob wir Kurz- oder Langvideos für dich schneiden."],
  cut: ["Material und Wirkung", "Hier legst du fest, wie dein Material aussieht und wie das Video wirken soll."],
  text: ["Text und Grafik", "Alles, was im Bild an Schrift und Grafik dazukommt."],
  sound: ["Ton", "Gute Videos hört man genauso gut, wie man sie sieht."],
  image: ["Bild", "Der Look deines Videos."],
  delivery: ["Lieferung und Service", "Wie du dein Video bekommst und wie wir dich begleiten."],
  result: [V2.result.heading, ""],
};

export default function ConfiguratorV3({ cat, initial, ui }: Props) {
  const [sel, setSel] = useState<SelV3>(initial);
  const [stepIdx, setStepIdx] = useState(0);
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [deltas, setDeltas] = useState<Deltas>({});
  const [units, setUnits] = useState<Units>({});
  const [loading, setLoading] = useState(false);
  const [cid] = useState(newId);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pendingToggle = useRef<{ option: string; on: boolean; before: number } | null>(null);
  const viewed = useRef(new Set<string>());
  const quoteRef = useRef<PublicQuote | null>(null);
  quoteRef.current = quote;

  const idx = Math.min(stepIdx, STEPS.length - 1);
  const step = STEPS[idx];
  const isLast = step === "result";
  const patch = useCallback((p: Partial<SelV3>) => setSel((s) => ({ ...s, ...p })), []);
  /** Änderung mit Messpunkt (welche Option, an oder aus, Preis davor). */
  const change = (name: string, on: boolean, p: Partial<SelV3>) => { pendingToggle.current = { option: name, on, before: quoteRef.current?.monthly ?? 0 }; patch(p); };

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
        if (res.ok) { const d = await res.json(); setQuote(d.quote); setDeltas(d.deltas); setUnits(d.units ?? {}); }
      } catch { /* letzter Preis bleibt stehen */ }
      finally { if (!ctrl.signal.aborted) setLoading(false); }
    }, 140);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [sel]);

  // Sitzungsprotokoll wie in V1 (vorhandener Mechanismus).
  useEffect(() => {
    const timer = setTimeout(() => send({ t: "conf", cid, sel, step, steps: STEPS.slice(0, idx + 1), monthly: quote?.monthly ?? null, q: window.location.search }), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, sel, idx, quote]);

  const hasPrice = quote !== null;
  useEffect(() => {
    if (!hasPrice || viewed.current.has(step)) return;
    viewed.current.add(step);
    const price = quoteRef.current?.monthly ?? 0;
    evt("konfigStepView", { step: idx + 1, name: step, price });
    if (step === "result") evt("konfigResultView", { price });
  }, [hasPrice, step, idx]);

  const shortOn = cat.platforms.some((p) => p.kind === "short" && sel.platforms.includes(p.id));
  const longOn = cat.platforms.some((p) => p.kind === "long" && sel.platforms.includes(p.id));
  const videos = (shortOn ? sel.qtyShort : 0) + (longOn ? sel.qtyLong : 0);
  const canNext = step !== "where" || videos > 0;
  const go = (i: number) => {
    setStepIdx(i);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      headingRef.current?.focus({ preventScroll: true });
    });
  };

  const showAgency = videos >= cat.agenturVolumenAb || sel.white;
  const agencyLinks: Links = { cal: cat.links.cal, whatsapp: cat.links.whatsapp };
  const priceNode = (compact: boolean) => <PriceView quote={quote} loading={loading} ui={ui} min={cat.minMonthly} compact={compact} />;
  const [title, intro] = TITLES[step];
  const ctx = { cat, sel, deltas, units, change, patch, shortOn, longOn };

  return (
    <div className="shell cv2">
      <header className="top">
        <div className="top-inner">
          <a className="brand logo-link" href="/" aria-label="ON-Media, zur Startseite"><Logo size={32} /><span>ON-Media</span></a>
          <span className="progress-txt" aria-live="polite">Schritt {idx + 1} von {STEPS.length}</span>
          <ThemeToggle />
        </div>
      </header>

      <main className="layout">
        <aside className="aside" aria-label="Richtwert"><div className="price-card desk-only">{priceNode(false)}</div></aside>
        <section className="stage">
          <div className="step" key={step}>
            <h1 className="step-title" ref={headingRef} tabIndex={-1}>{title}</h1>
            {intro && <p className="step-intro">{intro}</p>}
            {step === "who" && <WhoStep {...ctx} />}
            {step === "where" && <WhereStep {...ctx} agency={showAgency && !sel.white} agencyLinks={agencyLinks} />}
            {step === "cut" && <CutStep {...ctx} />}
            {step === "text" && <TextStep {...ctx} />}
            {step === "sound" && <SoundStep {...ctx} />}
            {step === "image" && <ImageStep {...ctx} />}
            {step === "delivery" && <DeliveryStep {...ctx} />}
            {step === "result" && <ResultStep cat={cat} sel={sel} quote={quote} ui={ui} agency={showAgency} agencyLinks={agencyLinks} cid={cid} />}
            <div className="nav nav-desktop">
              {idx > 0 && <button type="button" className="btn ghost" onClick={() => go(idx - 1)}>{ui.back}</button>}
              {!isLast && <button type="button" className="btn" disabled={!canNext} onClick={() => go(idx + 1)}>{ui.next}</button>}
            </div>
          </div>
        </section>
      </main>

      <div className="bar" role="region" aria-label="Dein Richtwert">
        <div className="bar-inner">
          {idx > 0 && (
            <button type="button" className="icon-btn" onClick={() => go(idx - 1)} aria-label={ui.back}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          )}
          <div className="bar-price">{priceNode(true)}</div>
          {isLast ? (
            <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{V2.hero.probeBtn}</button>
          ) : (
            <button type="button" className="btn" disabled={!canNext} onClick={() => go(idx + 1)}>{ui.next}</button>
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
  if (target === null) return <p className="price-note">{quote.empty ? "Wähle zuerst, wo dein Video laufen soll." : `Ab ${eur(min)} Euro im Monat. Erhöhe die Menge, dann siehst du den Preis.`}</p>;
  const display = shown === null ? target : Number.isInteger(target) ? Math.round(shown) : Math.round(shown * 2) / 2;
  return (
    <div data-loading={loading}>
      <div className="price-main">
        <span>{ui.from}</span>
        <span key={target} className="price-num pulse">{fmt(display)}</span>
        <span className={compact ? "unit" : undefined}>{ui.unit}</span>
      </div>
      {!compact && quote.perVideo !== null && <p className="price-sub">{fmt(quote.perVideo)} Euro pro Video</p>}
      {!compact && (quote.volumeDiscountPct ?? 0) > 0 && <p className="price-sub">Mengenrabatt {quote.volumeDiscountPct} % ist eingerechnet</p>}
      {!compact && <p className="price-hint">{ui.disclaimer}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- Bausteine */

type Ctx = { cat: Catalog; sel: SelV3; deltas: Deltas; units: Units; change: (name: string, on: boolean, p: Partial<SelV3>) => void; patch: (p: Partial<SelV3>) => void; shortOn: boolean; longOn: boolean };

/** Eine Antwortzeile: Name, Erklärtext und Preis. radio = eine Auswahl, switch = an oder aus. */
function Row({ role, on, title, info, price, sub, disabled, onClick }: { role: "radio" | "switch"; on: boolean; title: string; info?: string; price: string; sub?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" role={role} aria-checked={on} aria-disabled={disabled || undefined} className="sw-row" onClick={() => !disabled && onClick()} style={disabled ? { opacity: 0.5 } : undefined}>
      <span className="sw-text"><b>{title}</b>{info && <small>{info}</small>}</span>
      <span className="plus">{on ? <em className="dabei">dabei</em> : <>{price && <strong>{price}</strong>}{sub && <small>{sub}</small>}</>}</span>
    </button>
  );
}
const num = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const signed = (v: number) => (v < 0 ? `−${num(-v)}` : `+${num(v)}`);

/**
 * Preis einer Antwort: groß der Preis je Video (bei Auswahlgruppen im Vergleich zur gewählten Antwort, also auch als Ersparnis mit Minus),
 * klein darunter der Unterschied im Monat. Der Gesamtpreis oben bleibt unberührt.
 */
function priceOf(ctx: Ctx, key: string, ref?: string): { price: string; sub?: string } {
  const { units, deltas, shortOn, longOn } = ctx;
  const u = key ? units[key] : { short: 0, long: 0 }, r = ref ? units[ref] : undefined;
  if (!u) return { price: "" };
  const parts: string[] = [];
  const one = (v: number, base: number | undefined, name: string) => { const d = Math.round((v - (base ?? 0)) * 100) / 100; if (d !== 0) parts.push(`${signed(d)} € pro ${name}`); };
  if (shortOn) one(u.short, r?.short, longOn ? "Kurzvideo" : "Video");
  if (longOn) one(u.long, r?.long, longOn && shortOn ? "Langvideo" : "Video");
  const month = Math.round((deltas[key] ?? 0) - (ref ? deltas[ref] ?? 0 : 0));
  return { price: parts.length ? parts.join(", ") : "ohne Aufpreis", sub: month !== 0 ? `${signed(month)} € im Monat` : undefined };
}
function Q({ title, info, children }: { title: string; info?: string; children: React.ReactNode }) {
  return <div className="grp"><h2>{title}</h2>{info && <p className="group-info">{info}</p>}<div className="sw-list" role="group" aria-label={title}>{children}</div></div>;
}

/* ---------------------------------------------------------------- Schritte */

function WhoStep({ sel, change }: Ctx) {
  return (
    <>
      <Q title="Für dich selbst oder für deine Kunden?">
        <Row role="radio" on={!sel.white} title="Für mich selbst" info="Für deinen eigenen Kanal, dein Unternehmen oder deine Marke." price="" onClick={() => change("white", false, { white: false })} />
        <Row role="radio" on={sel.white} title="Für meine Kunden" info="Du bist Agentur oder Freelancer und gibst die Videos an deine Kunden weiter." price="" onClick={() => { evt("whiteLabelSelect", { ort: "schritt1" }); change("white", true, { white: true }); }} />
      </Q>
      {sel.white && (
        <div className="agency-box" role="note">
          <p><b>White Label</b></p>
          <p style={{ margin: 0 }}>Wir liefern unter deinem Namen, deine Kunden erfahren nichts von uns.</p>
        </div>
      )}
    </>
  );
}

function WhereStep({ cat, sel, patch, shortOn, longOn, agency, agencyLinks }: Ctx & { agency: boolean; agencyLinks: Links }) {
  const q = cat.quantity;
  const toggle = (id: string) => patch({ platforms: sel.platforms.includes(id) ? sel.platforms.filter((x) => x !== id) : [...sel.platforms, id] });
  const group = (kind: "short" | "long", title: string, info: string) => (
    <div className="grp">
      <h2>{title}</h2>
      <p className="group-info">{info}</p>
      <div className="chips">{cat.platforms.filter((p) => p.kind === kind).map((p) => <Chip key={p.id} label={p.label} on={sel.platforms.includes(p.id)} onClick={() => toggle(p.id)} />)}</div>
    </div>
  );
  return (
    <>
      {group("short", "Kurzvideos", "Hochkant, bis etwa 1 Minute.")}
      {group("long", "Langvideos", "Länger als eine Minute, zum Beispiel für YouTube, deine Webseite oder interne Schulungen.")}
      {!shortOn && !longOn && <p className="group-info">Wähle mindestens eine Plattform, dann geht es weiter.</p>}
      {shortOn && <NumberSlider label="Wie viele Kurzvideos pro Monat?" value={sel.qtyShort} min={q.short.min} max={q.short.max} step={1} presets={q.short.presets} unit=" Stück" onChange={(v) => patch({ qtyShort: v })} />}
      {longOn && (
        <div className="grp">
          <h2>Langvideos pro Monat</h2>
          <Stepper label="Wie viele Langvideos pro Monat?" value={sel.qtyLong} min={q.long.min} max={q.long.max} onChange={(v) => patch({ qtyLong: v })} />
          <NumberSlider label="Wie lang ist ein Langvideo ungefähr?" value={sel.longMinutes} min={q.longMinutes.min} max={q.longMinutes.max} step={q.longMinutes.step} presets={q.longMinutes.presets} unit=" Min" onChange={(v) => patch({ longMinutes: v })} />
        </div>
      )}
      <p className="group-info">Ein Video zählt nur einmal, egal auf wie vielen Plattformen es läuft.</p>
      {agency && <AgencyBox ort="schritt2" links={agencyLinks}><p className="or">{V2.agency.or}</p></AgencyBox>}
    </>
  );
}

function CutStep(ctx: Ctx) {
  const { sel, change } = ctx;
  const rm = sel.multi ? "multi" : undefined;
  const re = sel.effect === "dynamic" ? "effect:dynamic" : sel.effect === "story" ? "effect:story" : undefined;
  return (
    <>
      <Q title="Wie viele Aufnahmen schickst du uns pro Video?" info="Ein Gespräch oder Podcast mit mehreren Personen zählt auch als mehrere Aufnahmen.">
        <Row role="radio" on={!sel.multi} title="Eine Aufnahme" info="Zum Beispiel jemand spricht in die Kamera." {...priceOf(ctx, "", rm)} onClick={() => change("multi", false, { multi: false })} />
        <Row role="radio" on={sel.multi} title="Mehrere Aufnahmen" info="Mehrere Clips oder Kameras, die wir zusammensetzen." {...priceOf(ctx, "multi", rm)} onClick={() => change("multi", true, { multi: true })} />
      </Q>
      <Q title="Wie soll dein Video wirken?">
        <Row role="radio" on={sel.effect === "calm"} title="Ruhig und sachlich" info="Sauber geschnitten, ohne viel Tempo." {...priceOf(ctx, "", re)} onClick={() => change("effect:calm", true, { effect: "calm" })} />
        <Row role="radio" on={sel.effect === "dynamic"} title="Schnell und energiegeladen" info="Schnelle Schnitte und Zooms, die das Tempo hochhalten." {...priceOf(ctx, "effect:dynamic", re)} onClick={() => change("effect:dynamic", true, { effect: "dynamic" })} />
        <Row role="radio" on={sel.effect === "story"} disabled={!sel.multi} title="Er soll eine Geschichte erzählen" info={sel.multi ? "Schnitt mit Spannungsbogen, Tempo und Übergängen." : "Dafür brauchen wir mehrere Aufnahmen. Wähle oben „Mehrere Aufnahmen“."} {...(sel.multi ? priceOf(ctx, "effect:story", re) : { price: "" })} onClick={() => change("effect:story", true, { effect: "story" })} />
      </Q>
    </>
  );
}

function TextStep(ctx: Ctx) {
  const { sel, change, shortOn } = ctx;
  const rs = sel.subs === "std" ? "subs:std" : sel.subs === "anim" ? "subs:anim" : undefined;
  const ro = sel.overlay === "simple" ? "overlay:simple" : sel.overlay === "anim" ? "overlay:anim" : undefined;
  return (
    <>
      {shortOn && (
        <Q title="Sollen Untertitel ins Video?" info="Die meisten schauen Kurzvideos ohne Ton. Untertitel halten sie dran.">
          <Row role="radio" on={sel.subs === "none"} title="Ohne Untertitel" {...priceOf(ctx, "", rs)} onClick={() => change("subs:none", true, { subs: "none" })} />
          <Row role="radio" on={sel.subs === "std"} title="Standard" info="Sauberer Text in ruhiger Schrift." {...priceOf(ctx, "subs:std", rs)} onClick={() => change("subs:std", true, { subs: "std" })} />
          <Row role="radio" on={sel.subs === "anim"} title="Animiert" info="Die Wörter leuchten einzeln auf, wie von Instagram und TikTok bekannt." {...priceOf(ctx, "subs:anim", rs)} onClick={() => change("subs:anim", true, { subs: "anim" })} />
        </Q>
      )}
      <Q title="Sollen Einblendungen ins Video?" info="Dazu gehören Namen und Funktion, dein Logo am Anfang oder Ende und Titel.">
        <Row role="radio" on={sel.overlay === "none"} title="Ohne Einblendungen" {...priceOf(ctx, "", ro)} onClick={() => change("overlay:none", true, { overlay: "none" })} />
        <Row role="radio" on={sel.overlay === "simple"} title="Einfach" info="Schlicht eingeblendet." {...priceOf(ctx, "overlay:simple", ro)} onClick={() => change("overlay:simple", true, { overlay: "simple" })} />
        <Row role="radio" on={sel.overlay === "anim"} title="Animiert" info="Bewegt und passend zu deiner Marke." {...priceOf(ctx, "overlay:anim", ro)} onClick={() => change("overlay:anim", true, { overlay: "anim" })} />
      </Q>
    </>
  );
}

function SoundStep(ctx: Ctx) {
  const { sel, change } = ctx;
  const sw = (key: "tone" | "music" | "sfx", title: string, info: string) => (
    <Row role="switch" on={sel[key]} title={title} info={info} {...priceOf(ctx, key)} onClick={() => change(key, !sel[key], { [key]: !sel[key] })} />
  );
  return (
    <div className="sw-list" style={{ marginTop: 6 }}>
      {sw("tone", "Soll der Ton verbessert werden?", "Wir nehmen Rauschen heraus und gleichen die Lautstärke an.")}
      {sw("music", "Soll Musik hinterlegt werden?", "Passende Musik, die zu deinem Video passt.")}
      {sw("sfx", "Sollen Soundeffekte eingefügt werden?", "Kleine Effekte, die Übergänge und Momente betonen.")}
    </div>
  );
}

function ImageStep(ctx: Ctx) {
  const { sel, change, longOn, units } = ctx;
  return (
    <>
      <div className="sw-list" style={{ marginTop: 6 }}>
        <Row role="switch" on={sel.color} title="Color Correction oder Color Grading" info="Wir gleichen Helligkeit und Farben an und geben dem Video einen einheitlichen Look." {...priceOf(ctx, "color")} onClick={() => change("color", !sel.color, { color: !sel.color })} />
      </div>
      {longOn && (
        <div className="grp">
          <h2>Soll es ein Thumbnail geben?</h2>
          <p className="group-info">Das Thumbnail ist das Bild, bevor jemand dein Video antippt. Pro Langvideo kannst du 1, 2 oder 3 wählen.</p>
          <div className="chips">
            <Chip label="Keins" on={sel.thumbs === 0} onClick={() => change("thumb", false, { thumbs: 0 })} />
            {[1, 2, 3].map((n) => <Chip key={n} label={`${n} (${num(units[`thumb:${n}`]?.long ?? 0)} € pro Video)`} on={sel.thumbs === n} onClick={() => change("thumb", true, { thumbs: n })} />)}
          </div>
        </div>
      )}
    </>
  );
}

function DeliveryStep(ctx: Ctx) {
  const { sel, deltas, change, longOn } = ctx;
  const sw = (key: "publish" | "clips" | "express", title: string, info: string) => (
    <Row role="switch" on={sel[key]} title={title} info={info} {...priceOf(ctx, key)} onClick={() => change(key, !sel[key], { [key]: !sel[key] })} />
  );
  return (
    <div className="sw-list" style={{ marginTop: 6 }}>
      {sw("publish", "Sollen wir es für dich hochladen?", "Wir laden dein Video hoch, mit Titel und Text. Der Preis gilt je Video, egal auf wie vielen Plattformen.")}
      {longOn && sw("clips", "Sollen wir aus deinem Video zusätzlich kurze Ausschnitte für Instagram oder TikTok machen?", "Wir schneiden die stärksten Momente als kurze Hochkant-Clips heraus. Ab 10 Euro pro Video, die genaue Anzahl klären wir im Gespräch.")}
      {sw("express", "Brauchst du das Video besonders schnell?", "Wir ziehen dein Video vor. Der Aufschlag gilt nur auf den Grundpreis.")}
      <Row role="switch" on={sel.consulting} title="Möchtest du, dass wir dich regelmäßig beraten, welche Videos und Themen bei dir funktionieren?" info="Ein fester Betrag pro Monat." price={`+${num(deltas.consulting ?? 0)} € im Monat`} onClick={() => change("consulting", !sel.consulting, { consulting: !sel.consulting })} />
      <Row role="switch" on={sel.onboardingExt} title="Erweitertes Onboarding" info="Wir gehen am Anfang gemeinsam deine Wünsche und deinen Stil durch und du bekommst eine Anleitung fürs richtige Filmen. Einmalig." price={`+${num(deltas.onboardingExt ?? 0)} € einmalig`} onClick={() => change("onboardingExt", !sel.onboardingExt, { onboardingExt: !sel.onboardingExt })} />
    </div>
  );
}

/* ---------------------------------------------------------------- Ergebnis */

function ResultStep({ cat, sel, quote, ui, agency, agencyLinks, cid }: { cat: Catalog; sel: SelV3; quote: PublicQuote | null; ui: Props["ui"]; agency: boolean; agencyLinks: Links; cid: string }) {
  const whiteLabel = sel.white;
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
        </>
      )}
      <div className="field"><label htmlFor={`f-msg-${trialForm}`}>Beschreibung <span>(optional)</span></label><textarea id={`f-msg-${trialForm}`} rows={4} placeholder="Was soll im Video passieren? Was ist dir wichtig?" value={form.message} onChange={set("message")} /></div>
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

  const links = (
    <div className={`alt-row${whiteLabel ? " equal" : ""}`}>
      {whiteLabel && <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); setShowProbe(true); requestAnimationFrame(() => document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}>{V2.result.probeBtn}</button>}
      {!whiteLabel && <button type="button" className="btn ghost" aria-expanded={direct} onClick={() => setDirect((d) => !d)}>Direkt anfragen</button>}
      <TrackLink className="btn ghost" href={agencyLinks.cal} newTab name="calClick" data={{ ort: "ergebnis" }}>15 Min Gespräch</TrackLink>
      <TrackLink className="btn ghost" href={cat.links.whatsapp} newTab name="whatsappClick" data={{ ort: "ergebnis" }}>WhatsApp</TrackLink>
    </div>
  );
  const disc = quote.volumeDiscountPct ?? 0;

  return (
    <>
      <div className="summary-total">{ui.from} {fmt(total === null ? 0 : Math.round(total))} {ui.unit.split(" ")[0]}</div>
      <p className="group-info" style={{ margin: 0 }}>{ui.unit.replace(/^Euro /, "")}, netto{quote.perVideo !== null ? `, ${fmt(quote.perVideo)} Euro pro Video` : ""}</p>
      {disc > 0 && <p className="callout">Mengenrabatt: {disc} % auf den Schnitt, die Hälfte auf die Extras. Er ist im Preis schon eingerechnet.</p>}
      {quote.firstMonth && <p className="callout">Im ersten Monat zahlst du {fmt(quote.firstMonth.monthly)} Euro statt {fmt(quote.monthly)} Euro.</p>}
      <p className="price-hint" style={{ fontSize: 15 }}>{whiteLabel ? "Richtpreis. Für Agenturen machen wir ein individuelles Angebot, lass uns kurz sprechen." : ui.disclaimer}</p>
      <ul className="res-lines">
        {quote.lines.map((l) => <li key={l.key}>{l.label}{l.detail ? ` (${l.detail})` : ""}: {fmt(l.amount)} Euro</li>)}
        {quote.once.map((l) => <li key={l.key}>{l.label}, {l.detail}: {fmt(l.amount)} Euro</li>)}
      </ul>
      <p className="callout">{V2.result.sentence}</p>

      {agency && <AgencyBox ort="ergebnis" links={agencyLinks}><p className="or">{V2.agency.or}</p></AgencyBox>}
      {whiteLabel && links}

      {showProbe && (
        <form className="probe-form" id="probe-form" onSubmit={submit(true)} noValidate>
          {fields(true)}
          <button type="submit" className="btn" disabled={busy} onClick={() => evt("probeClick", { ort: "ergebnis" })}>{busy ? "Wird gesendet …" : V2.result.probeBtn}</button>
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
    </>
  );
}
