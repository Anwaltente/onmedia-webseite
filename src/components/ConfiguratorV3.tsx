"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import type { Catalog } from "@/lib/konfigurator.public";
import type { SelV3 } from "@/lib/pricing-v3";
import type { PublicQuote } from "@/lib/types";
import { evt, getPid, newId, send } from "@/lib/track";
import { TEXT_DEFAULTS } from "@/lib/texts";
import { eur } from "@/lib/v2-texts";
import AgencyBox from "./AgencyBox";
import TrackLink from "./TrackLink";
import { Chip, NumberSlider, Stepper, fmt, useCountUp } from "./ui";

type Props = {
  /** Texte aus dem Admin (Schlüssel siehe texts.ts). */
  t: Record<string, string>;
  cat: Catalog;
  /** Erstmonatsrabatt: ganzer Satz für Schritt 2 und die Frist für den Ergebnisschritt. Leer = kein Rabatt. */
  offer: { text: string; frist: string } | null;
  initial: SelV3;
  /** Beschriftungen aus der Konfiguration (Weiter, Zurück, Preiseinheit, Pflichtfelder). */
  ui: { next: string; back: string; unit: string; from: string; consent: string; disclaimer: string };
};
type StepKey = "who" | "where" | "cut" | "text" | "sound" | "image" | "delivery" | "result";
const STEPS: StepKey[] = ["who", "where", "cut", "text", "sound", "image", "delivery", "result"];
type Deltas = Record<string, number>;
type Units = Record<string, { short: number; long: number }>;
type Links = { cal: string; whatsapp: string };

const TITLE_KEYS: Record<StepKey, [string, string]> = {
  who: ["k_who_t", "k_who_i"], where: ["k_where_t", "k_where_i"], cut: ["k_cut_t", "k_cut_i"], text: ["k_text_t", "k_text_i"],
  sound: ["k_sound_t", "k_sound_i"], image: ["k_image_t", "k_image_i"], delivery: ["k_delivery_t", "k_delivery_i"], result: ["k_result_t", ""],
};
type T = (key: string) => string;
/** Platzhalter %name% in einem Admin-Text ersetzen. */
const fill = (s: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [k, x]) => a.split(`%${k}%`).join(String(x)), s);

export default function ConfiguratorV3({ cat, initial, ui, offer, t: texts }: Props) {
  const t: T = (k) => texts[k] ?? TEXT_DEFAULTS[k] ?? "";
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
    if (step === "where" && sel.billing === "bedarf" && i > idx) evt("konfigBedarfMenge", { menge: videos });
    setStepIdx(i);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      headingRef.current?.focus({ preventScroll: true });
    });
  };

  const showAgency = videos >= cat.agenturVolumenAb || sel.white;
  const agencyLinks: Links = { cal: cat.links.cal, whatsapp: cat.links.whatsapp };
  const priceNode = (compact: boolean) => <PriceView t={t} cat={cat} quote={quote} loading={loading} ui={ui} min={cat.minMonthly} compact={compact} />;
  const [title, intro] = [t(TITLE_KEYS[step][0]), TITLE_KEYS[step][1] ? t(TITLE_KEYS[step][1]) : ""];
  const ctx = { t, cat, sel, deltas, units, change, patch, shortOn, longOn };
  const agencyT = { text: t("a_text"), cal: t("a_cal"), whatsapp: t("a_wa") };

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
            {step === "where" && offer && <p className="callout offer">{offer.text}</p>}
            {step === "who" && <WhoStep {...ctx} />}
            {step === "where" && <WhereStep {...ctx} agency={showAgency && !sel.white} agencyLinks={agencyLinks} agencyT={agencyT} />}
            {step === "cut" && <CutStep {...ctx} />}
            {step === "text" && <TextStep {...ctx} />}
            {step === "sound" && <SoundStep {...ctx} />}
            {step === "image" && <ImageStep {...ctx} />}
            {step === "delivery" && <DeliveryStep {...ctx} />}
            {step === "result" && <ResultStep offer={offer} t={t} agencyT={agencyT} cat={cat} sel={sel} quote={quote} ui={ui} agency={showAgency} agencyLinks={agencyLinks} cid={cid} />}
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
            <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{t("h_probeShort")}</button>
          ) : (
            <button type="button" className="btn" disabled={!canNext} onClick={() => go(idx + 1)}>{ui.next}</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Preis */

function PriceView({ t, cat, quote, loading, ui, min, compact }: { t: T; cat: Catalog; quote: PublicQuote | null; loading: boolean; ui: Props["ui"]; min: number; compact: boolean }) {
  const bedarf = quote?.billing === "bedarf";
  const split = bedarf && quote?.perShort != null && quote?.perLong != null;
  const perMain = bedarf && quote ? (split ? (compact ? Math.min(quote.perShort!, quote.perLong!) : quote.perShort!) : quote.perVideo) : null;
  const target = bedarf ? perMain : (quote?.monthly ?? null);
  const shown = useCountUp(target);
  if (!quote) return <p className="price-note">{t("k_wait")}</p>;
  if (target === null) return <p className="price-note">{quote.empty ? t("k_first") : `Ab ${eur(min)} Euro im Monat. Erhöhe die Menge, dann siehst du den Preis.`}</p>;
  const display = shown === null ? target : Number.isInteger(target) ? Math.round(shown) : Math.round(shown * 2) / 2;
  if (bedarf) {
    const vars = { min: cat.bedarf.minBilling, max: cat.bedarf.maxPerDelivery };
    return (
      <div data-loading={loading}>
        <div className="price-main">
          {(compact && split) && <span>{ui.from}</span>}
          <span key={target} className="price-num pulse">{fmt(display)}</span>
          <span className={compact ? "unit" : undefined}>{split && !compact ? "Euro pro Kurzvideo" : "Euro pro Video"}</span>
        </div>
        {!compact && split && <div className="price-main second"><span key={quote.perLong} className="price-num pulse">{fmt(quote.perLong!)}</span><span>Euro pro Langvideo</span></div>}
        {!compact && quote.monthly !== null && <p className="price-sub">{fill(t("k_bedarf_ex"), { n: quote.videos, sum: fmt(quote.monthly) })}</p>}
        {!compact && quote.firstMonth && <p className="price-first">{fill(t("k_bedarf_first"), { sum: fmt(quote.firstMonth.monthly) })}</p>}
        {!compact && <p className="price-hint">{fill(t("k_bedarf_rules"), vars)}</p>}
        {!compact && <p className="price-hint">{ui.disclaimer}</p>}
      </div>
    );
  }
  return (
    <div data-loading={loading}>
      <div className="price-main">
        <span>{ui.from}</span>
        <span key={target} className="price-num pulse">{fmt(display)}</span>
        <span className={compact ? "unit" : undefined}>{ui.unit}</span>
      </div>
      {!compact && quote.perVideo !== null && <p className="price-sub">{fmt(quote.perVideo)} Euro pro Video</p>}
      {!compact && quote.firstMonth && <p className="price-first">Erster Monat: {fmt(quote.firstMonth.monthly)} Euro</p>}
      {!compact && (quote.volumeDiscountPct ?? 0) > 0 && <p className="price-sub">Mengenrabatt {quote.volumeDiscountPct} % ist eingerechnet</p>}
      {!compact && <p className="price-hint">{ui.disclaimer}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- Bausteine */

type Ctx = { t: T; cat: Catalog; sel: SelV3; deltas: Deltas; units: Units; change: (name: string, on: boolean, p: Partial<SelV3>) => void; patch: (p: Partial<SelV3>) => void; shortOn: boolean; longOn: boolean };

/** Eine Antwortzeile: Name, Erklärtext und Preis. radio = eine Auswahl, switch = an oder aus. */
type PLine = { amt: string; unit: string };
function Row({ dabei, role, on, title, info, price, lines, sub, disabled, onClick }: { dabei: string; role: "radio" | "switch"; on: boolean; title: string; info?: string; price: string; lines?: PLine[]; sub?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" role={role} aria-checked={on} aria-disabled={disabled || undefined} className="sw-row" onClick={() => !disabled && onClick()} style={disabled ? { opacity: 0.5 } : undefined}>
      <span className="sw-text"><b>{title}</b>{info && <small>{info}</small>}</span>
      <span className="plus">{on ? <em className="dabei">{dabei}</em> : <>{lines && lines.length > 0 ? <span className="pl">{lines.map((l) => <span key={l.unit} className="pl-row"><strong>{l.amt}</strong><small>pro {l.unit}</small></span>)}</span> : price && <strong>{price}</strong>}{sub && <small>{sub}</small>}</>}</span>
    </button>
  );
}
const num = (v: number) => Math.round(v).toLocaleString("de-DE", { maximumFractionDigits: 0 });
const signed = (v: number) => (v < 0 ? `−${num(-v)}` : `+${num(v)}`);

/**
 * Preis einer Antwort: groß der Preis je Video (bei Auswahlgruppen im Vergleich zur gewählten Antwort, also auch als Ersparnis mit Minus),
 * klein darunter der Unterschied im Monat. Der Gesamtpreis oben bleibt unberührt.
 */
function priceOf(ctx: Ctx, key: string, ref?: string): { price: string; lines?: PLine[]; sub?: string } {
  const { units, deltas, shortOn, longOn } = ctx;
  const u = key ? units[key] : { short: 0, long: 0 }, r = ref ? units[ref] : undefined;
  if (!u) return { price: "" };
  const parts: string[] = [], lines: PLine[] = [];
  const one = (v: number, base: number | undefined, name: string) => { const raw = v - (base ?? 0), d = Math.abs(raw) < 0.005 ? 0 : Math.sign(raw) * Math.max(1, Math.round(Math.abs(raw))); if (d !== 0) { parts.push(`${signed(d)} € pro ${name}`); lines.push({ amt: `${signed(d)} €`, unit: name }); } };
  if (shortOn) one(u.short, r?.short, longOn ? "Kurzvideo" : "Video");
  if (longOn) one(u.long, r?.long, longOn && shortOn ? "Langvideo" : "Video");
  const month = Math.round((deltas[key] ?? 0) - (ref ? deltas[ref] ?? 0 : 0));
  return { price: parts.length ? parts.join(", ") : "ohne Aufpreis", lines: shortOn && longOn ? lines : undefined, sub: month !== 0 ? `${signed(month)} € im Monat` : undefined };
}
function Q({ title, info, children }: { title: string; info?: string; children: React.ReactNode }) {
  return <div className="grp"><h2>{title}</h2>{info && <p className="group-info">{info}</p>}<div className="sw-list" role="group" aria-label={title}>{children}</div></div>;
}

/* ---------------------------------------------------------------- Schritte */

function WhoStep(ctx: Ctx) {
  const { sel, change, t } = ctx;
  return (
    <>
      <Q title={t("k_who_q")}>
        <Row dabei={t("k_dabei")} role="radio" on={!sel.white} title={t("k_self_t")} info={t("k_self_i")} price="" onClick={() => change("white", false, { white: false })} />
        <Row dabei={t("k_dabei")} role="radio" on={sel.white} title={t("k_cust_t")} info={t("k_cust_i")} price="" onClick={() => { evt("whiteLabelSelect", { ort: "schritt1" }); change("white", true, { white: true }); }} />
      </Q>
      {sel.white && (
        <div className="agency-box" role="note">
          <p><b>{t("k_wl_t")}</b></p>
          <p style={{ margin: 0 }}>{t("k_wl_i")}</p>
        </div>
      )}
    </>
  );
}

function WhereStep({ t, cat, sel, patch, shortOn, longOn, agency, agencyLinks, agencyT }: Ctx & { agency: boolean; agencyLinks: Links; agencyT: { text: string; cal: string; whatsapp: string } }) {
  const q = cat.quantity;
  const toggle = (id: string) => patch({ platforms: sel.platforms.includes(id) ? sel.platforms.filter((x) => x !== id) : [...sel.platforms, id] });
  const group = (kind: "short" | "long", title: string, info: string) => (
    <div className="grp">
      <h2>{title}</h2>
      <p className="group-info">{info}</p>
      <div className="chips">{cat.platforms.filter((p) => p.kind === kind).map((p) => <Chip key={p.id} label={p.label} on={sel.platforms.includes(p.id)} onClick={() => toggle(p.id)} />)}</div>
    </div>
  );
  const vars = { pct: cat.bedarf.markupPct, min: cat.bedarf.minBilling, max: cat.bedarf.maxPerDelivery };
  const setBilling = (billing: SelV3["billing"]) => { if (billing === sel.billing) return; evt("konfigBillingToggle", { modus: billing, vorher: sel.billing, videos: (shortOn ? sel.qtyShort : 0) + (longOn ? sel.qtyLong : 0) }); patch({ billing }); };
  return (
    <>
      <Q title={t("k_bill_t")}>
        <Row dabei={t("k_dabei")} role="radio" on={sel.billing === "monat"} title={t("k_bill_month")} info={t("k_bill_month_i")} price="" onClick={() => setBilling("monat")} />
        <Row dabei={t("k_dabei")} role="radio" on={sel.billing === "bedarf"} title={t("k_bill_need")} info={fill(t("k_bill_need_i"), vars)} price="" onClick={() => setBilling("bedarf")} />
      </Q>
      {sel.billing === "bedarf" && <p className="callout">{fill(t("k_bedarf_rules"), vars)} {fill(t("k_bedarf_hint"), vars)}</p>}
      {group("short", t("k_short_t"), t("k_short_i"))}
      {group("long", t("k_long_t"), t("k_long_i"))}
      {!shortOn && !longOn && <p className="group-info">{t("k_pick")}</p>}
      {(shortOn || longOn) && sel.billing !== "bedarf" && <h2 className="qty-h">{t("k_qty_t")}</h2>}
      {shortOn && sel.billing !== "bedarf" && <NumberSlider label={t("k_qshort")} value={sel.qtyShort} min={q.short.min} max={q.short.max} step={1} presets={q.short.presets} unit=" Stück" onChange={(v) => patch({ qtyShort: v })} />}
      {longOn && (
        <div className="grp">
          <h2>{t("k_long_t")}</h2>
          {sel.billing !== "bedarf" && <Stepper label={t("k_qlong")} value={sel.qtyLong} min={q.long.min} max={q.long.max} onChange={(v) => patch({ qtyLong: v })} />}
          <NumberSlider label={t("k_qlen")} value={sel.longMinutes} min={q.longMinutes.min} max={q.longMinutes.max} step={q.longMinutes.step} presets={q.longMinutes.presets} unit=" Min" onChange={(v) => patch({ longMinutes: v })} />
        </div>
      )}
      <p className="group-info">{t("k_once")}</p>
      {agency && <AgencyBox ort="schritt2" links={agencyLinks} t={agencyT}><p className="or">{t("a_or")}</p></AgencyBox>}
    </>
  );
}

function CutStep(ctx: Ctx) {
  const { sel, change, t } = ctx;
  const d = t("k_dabei");
  const rm = sel.multi ? "multi" : undefined;
  const re = sel.effect === "dynamic" ? "effect:dynamic" : sel.effect === "story" ? "effect:story" : undefined;
  return (
    <>
      <Q title={t("k_multi_q")} info={t("k_multi_i")}>
        <Row dabei={d} role="radio" on={!sel.multi} title={t("k_one_t")} info={t("k_one_i")} {...priceOf(ctx, "", rm)} onClick={() => change("multi", false, { multi: false })} />
        <Row dabei={d} role="radio" on={sel.multi} title={t("k_many_t")} info={t("k_many_i")} {...priceOf(ctx, "multi", rm)} onClick={() => change("multi", true, { multi: true })} />
      </Q>
      <Q title={t("k_eff_q")}>
        <Row dabei={d} role="radio" on={sel.effect === "calm"} title={t("k_calm_t")} info={t("k_calm_i")} {...priceOf(ctx, "", re)} onClick={() => change("effect:calm", true, { effect: "calm" })} />
        <Row dabei={d} role="radio" on={sel.effect === "dynamic"} title={t("k_dyn_t")} info={t("k_dyn_i")} {...priceOf(ctx, "effect:dynamic", re)} onClick={() => change("effect:dynamic", true, { effect: "dynamic" })} />
        <Row dabei={d} role="radio" on={sel.effect === "story"} disabled={!sel.multi} title={t("k_story_t")} info={sel.multi ? t("k_story_i") : t("k_story_off")} {...(sel.multi ? priceOf(ctx, "effect:story", re) : { price: "" })} onClick={() => change("effect:story", true, { effect: "story" })} />
      </Q>
    </>
  );
}

function TextStep(ctx: Ctx) {
  const { sel, change, shortOn, t } = ctx;
  const d = t("k_dabei");
  const rs = sel.subs === "std" ? "subs:std" : sel.subs === "anim" ? "subs:anim" : undefined;
  const ro = sel.overlay === "simple" ? "overlay:simple" : sel.overlay === "anim" ? "overlay:anim" : undefined;
  return (
    <>
      {shortOn && (
        <Q title={t("k_sub_q")} info={t("k_sub_i")}>
          <Row dabei={d} role="radio" on={sel.subs === "none"} title={t("k_sub_none")} {...priceOf(ctx, "", rs)} onClick={() => change("subs:none", true, { subs: "none" })} />
          <Row dabei={d} role="radio" on={sel.subs === "std"} title={t("k_sub_std_t")} info={t("k_sub_std_i")} {...priceOf(ctx, "subs:std", rs)} onClick={() => change("subs:std", true, { subs: "std" })} />
          <Row dabei={d} role="radio" on={sel.subs === "anim"} title={t("k_sub_anim_t")} info={t("k_sub_anim_i")} {...priceOf(ctx, "subs:anim", rs)} onClick={() => change("subs:anim", true, { subs: "anim" })} />
        </Q>
      )}
      <Q title={t("k_ov_q")} info={t("k_ov_i")}>
        <Row dabei={d} role="radio" on={sel.overlay === "none"} title={t("k_ov_none")} {...priceOf(ctx, "", ro)} onClick={() => change("overlay:none", true, { overlay: "none" })} />
        <Row dabei={d} role="radio" on={sel.overlay === "simple"} title={t("k_ov_simple_t")} info={t("k_ov_simple_i")} {...priceOf(ctx, "overlay:simple", ro)} onClick={() => change("overlay:simple", true, { overlay: "simple" })} />
        <Row dabei={d} role="radio" on={sel.overlay === "anim"} title={t("k_ov_anim_t")} info={t("k_ov_anim_i")} {...priceOf(ctx, "overlay:anim", ro)} onClick={() => change("overlay:anim", true, { overlay: "anim" })} />
      </Q>
    </>
  );
}

function SoundStep(ctx: Ctx) {
  const { sel, change, t } = ctx;
  const sw = (key: "tone" | "music" | "sfx") => (
    <Row dabei={t("k_dabei")} role="switch" on={sel[key]} title={t(`k_${key}_t`)} info={t(`k_${key}_i`)} {...priceOf(ctx, key)} onClick={() => change(key, !sel[key], { [key]: !sel[key] })} />
  );
  return <div className="sw-list" style={{ marginTop: 6 }}>{sw("tone")}{sw("music")}{sw("sfx")}</div>;
}

function ImageStep(ctx: Ctx) {
  const { sel, change, longOn, units, t } = ctx;
  return (
    <>
      <div className="sw-list" style={{ marginTop: 6 }}>
        <Row dabei={t("k_dabei")} role="switch" on={sel.color} title={t("k_color_t")} info={t("k_color_i")} {...priceOf(ctx, "color")} onClick={() => change("color", !sel.color, { color: !sel.color })} />
      </div>
      {longOn && (
        <div className="grp">
          <h2>{t("k_thumb_q")}</h2>
          <p className="group-info">{t("k_thumb_i")}</p>
          <div className="chips">
            <Chip label={t("k_thumb_none")} on={sel.thumbs === 0} onClick={() => change("thumb", false, { thumbs: 0 })} />
            {[1, 2, 3].map((n) => <Chip key={n} label={`${n} (${num(units[`thumb:${n}`]?.long ?? 0)} € pro Video)`} on={sel.thumbs === n} onClick={() => change("thumb", true, { thumbs: n })} />)}
          </div>
        </div>
      )}
    </>
  );
}

function DeliveryStep(ctx: Ctx) {
  const { sel, deltas, change, longOn, t } = ctx;
  const d = t("k_dabei");
  const sw = (key: "publish" | "clips" | "express", tk: string) => (
    <Row dabei={d} role="switch" on={sel[key]} title={t(`k_${tk}_t`)} info={t(`k_${tk}_i`)} {...priceOf(ctx, key)} onClick={() => change(key, !sel[key], { [key]: !sel[key] })} />
  );
  return (
    <div className="sw-list" style={{ marginTop: 6 }}>
      {sw("publish", "pub")}
      {longOn && sw("clips", "clips")}
      {sw("express", "exp")}
      <Row dabei={d} role="switch" on={sel.consulting} title={t("k_cons_t")} info={t("k_cons_i")} price={`+${num(deltas.consulting ?? 0)} € im Monat`} onClick={() => change("consulting", !sel.consulting, { consulting: !sel.consulting })} />
      <Row dabei={d} role="switch" on={sel.onboardingExt} title={t("k_onb_t")} info={t("k_onb_i")} price={`+${num(deltas.onboardingExt ?? 0)} € einmalig`} onClick={() => change("onboardingExt", !sel.onboardingExt, { onboardingExt: !sel.onboardingExt })} />
    </div>
  );
}

/* ---------------------------------------------------------------- Ergebnis */

function ResultStep({ offer, t, agencyT, cat, sel, quote, ui, agency, agencyLinks, cid }: { offer: Props["offer"]; t: T; agencyT: { text: string; cal: string; whatsapp: string }; cat: Catalog; sel: SelV3; quote: PublicQuote | null; ui: Props["ui"]; agency: boolean; agencyLinks: Links; cid: string }) {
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

  if (!quote) return <p className="step-intro">{t("k_wait")}</p>;
  if (quote.monthly === null) return <p className="callout warn">Ab {eur(cat.minMonthly)} Euro im Monat. Geh einen Schritt zurück und erhöhe die Menge.</p>;

  const links = (
    <div className={`alt-row${whiteLabel ? " equal" : ""}`}>
      {whiteLabel && <button type="button" className="btn" onClick={() => { evt("probeClick", { ort: "ergebnis" }); setShowProbe(true); requestAnimationFrame(() => document.getElementById("probe-form")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}>{t("k_probe_btn")}</button>}
      {!whiteLabel && <button type="button" className="btn ghost" aria-expanded={direct} onClick={() => setDirect((d) => !d)}>{t("k_direct")}</button>}
      <TrackLink className="btn ghost" href={agencyLinks.cal} newTab name="calClick" data={{ ort: "ergebnis" }}>{t("k_call")}</TrackLink>
      <TrackLink className="btn ghost" href={cat.links.whatsapp} newTab name="whatsappClick" data={{ ort: "ergebnis" }}>{t("k_wa")}</TrackLink>
    </div>
  );
  const disc = quote.volumeDiscountPct ?? 0;
  const bedarf = quote.billing === "bedarf";
  const bvars = { min: cat.bedarf.minBilling, max: cat.bedarf.maxPerDelivery };

  return (
    <>
      {bedarf ? (
        <>
          <div className="summary-total">{quote.perShort != null ? `${fmt(quote.perShort)} Euro pro Kurzvideo` : `${fmt(quote.perVideo ?? 0)} Euro pro Video`}</div>
          {quote.perLong != null && <div className="summary-total">{fmt(quote.perLong)} Euro pro Langvideo</div>}
          <p className="group-info" style={{ margin: 0 }}>netto. {fill(t("k_bedarf_ex"), { n: quote.videos, sum: fmt(quote.monthly) })}. {t("k_qty_est")}</p>
          <p className="callout">{fill(t("k_bedarf_rules"), bvars)} {fill(t("k_bedarf_hint"), bvars)}</p>
        </>
      ) : (
        <>
          <div className="summary-total">{ui.from} {fmt(total === null ? 0 : Math.round(total))} {ui.unit.split(" ")[0]}</div>
          <p className="group-info" style={{ margin: 0 }}>{ui.unit.replace(/^Euro /, "")}, netto{quote.perVideo !== null ? `, ${fmt(quote.perVideo)} Euro pro Video` : ""}</p>
        </>
      )}
      {disc > 0 && <p className="callout">Mengenrabatt: {disc} % auf den Schnitt, die Hälfte auf die Extras. Er ist im Preis schon eingerechnet.</p>}
      {quote.firstMonth && <p className="callout">{bedarf ? "Im Beispielmonat" : "Im ersten Monat"} zahlst du {fmt(quote.firstMonth.monthly)} Euro statt {fmt(quote.monthly)} Euro{offer ? `, wenn du dich ${offer.frist} entscheidest` : ""}.</p>}
      <p className="price-hint" style={{ fontSize: 15 }}>{whiteLabel ? t("k_wl_price") : ui.disclaimer}</p>
      {bedarf && <p className="group-info" style={{ marginBottom: 4 }}>Beispielrechnung für {quote.videos} Videos im Monat:</p>}
      <ul className="res-lines">
        {quote.lines.map((l) => <li key={l.key}>{l.label}{l.detail ? ` (${l.detail})` : ""}: {fmt(l.amount)} Euro</li>)}
        {quote.once.map((l) => <li key={l.key}>{l.label}, {l.detail}: {fmt(l.amount)} Euro</li>)}
      </ul>
      <p className="callout">{t("k_sentence")}</p>

      {agency && <AgencyBox ort="ergebnis" links={agencyLinks} t={agencyT}><p className="or">{t("a_or")}</p></AgencyBox>}
      {whiteLabel && links}

      {showProbe && (
        <form className="probe-form" id="probe-form" onSubmit={submit(true)} noValidate>
          {fields(true)}
          <button type="submit" className="btn" disabled={busy} onClick={() => evt("probeClick", { ort: "ergebnis" })}>{busy ? "Wird gesendet …" : t("k_probe_btn")}</button>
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
