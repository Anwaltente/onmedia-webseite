"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import type { Catalog } from "@/lib/konfigurator.public";
import type { SelV3 } from "@/lib/pricing-v3";
import type { PublicQuote } from "@/lib/types";
import { evt, getPid, newId, send } from "@/lib/track";
import { TEXT_DEFAULTS } from "@/lib/texts";
import { eur, waHref } from "@/lib/v2-texts";
import { configSummary, personalReason } from "@/lib/summary";
import AgencyBox from "./AgencyBox";
import TrackLink from "./TrackLink";
import { Chip, NumberSlider, Stepper, fmt, fmtPrice, useCountUp } from "./ui";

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
type StepKey = "who" | "where" | "cut" | "text" | "image" | "delivery" | "result";
const STEPS_ALL: StepKey[] = ["who", "where", "cut", "text", "image", "delivery", "result"];
type Deltas = Record<string, number>;
type Units = Record<string, { short: number; long: number }>;
type Links = { cal: string; whatsapp: string };

const TITLE_KEYS: Record<StepKey, [string, string]> = {
  who: ["k_who_t", "k_who_i"], where: ["k_where_t", "k_where_i"], cut: ["k_cut_t", "k_cut_i"], text: ["k_text_t", "k_text_i"],
  image: ["k_image_t", "k_image_i"], delivery: ["k_delivery_t", "k_delivery_i"], result: ["k_result2_t", ""],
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

  const shortOn = cat.platforms.some((p) => p.kind === "short" && sel.platforms.includes(p.id));
  const longOn = cat.platforms.some((p) => p.kind === "long" && sel.platforms.includes(p.id));
  // Der Schritt Bild enthält nur Thumbnails und gilt nur für Langvideos.
  const STEPS = STEPS_ALL.filter((k) => k !== "image" || longOn);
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
    const q = quoteRef.current;
    const price = q?.monthly ?? 0;
    evt("konfigStepView", { step: idx + 1, name: step, price });
    if (step === "result") evt("konfigResultView", { price, gesamtpreis: price, preisProVideo: q?.perShort ?? q?.perVideo ?? 0, modus: q?.billing ?? "monat" });
  }, [hasPrice, step, idx]);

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
  const personal = personalReason(sel, quote, cat.personalOffer);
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
            {step === "where" && offer && sel.billing !== "bedarf" && <p className="callout offer">{offer.text}</p>}
            {step === "who" && <WhoStep {...ctx} />}
            {step === "where" && <WhereStep {...ctx} agency={showAgency && !sel.white} agencyLinks={agencyLinks} agencyT={agencyT} />}
            {step === "cut" && <CutStep {...ctx} />}
            {step === "text" && <TextStep {...ctx} />}
            {step === "image" && <ImageStep {...ctx} />}
            {step === "delivery" && <DeliveryStep {...ctx} personal={personal} calHref={cat.links.cal} />}
            {step === "result" && <ResultStep offer={offer} t={t} cat={cat} sel={sel} quote={quote} ui={ui} cid={cid} />}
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
            <button type="button" className="btn" onClick={() => document.getElementById("save-form")?.scrollIntoView({ behavior: "smooth", block: "start" })}>{t("k_save_bar")}</button>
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
  const split = quote?.perShort != null && quote?.perLong != null;
  const target = quote ? (split ? (compact ? Math.min(quote.perShort!, quote.perLong!) : quote.perShort!) : quote.perVideo) : null;
  const shown = useCountUp(target);
  if (!quote) return <p className="price-note">{t("k_wait")}</p>;
  if (target === null) return <p className="price-note">{quote.empty ? t("k_first") : `Ab ${eur(min)} Euro im Monat. Erhöhe die Menge, dann siehst du den Preis.`}</p>;
  const display = shown === null || Math.abs(shown - target) < 0.005 ? target : Math.round(shown);
  const cons = quote.lines.find((l) => l.key === "consulting")?.amount ?? 0;
  return (
    <div data-loading={loading}>
      <div className="price-main">
        {(!bedarf || (compact && split)) && <span>{ui.from}</span>}
        <span key={target} className="price-num pulse">{fmtPrice(display)}</span>
        <span className={compact ? "unit" : undefined}>{split && !compact ? "Euro pro Kurzvideo" : "Euro pro Video"}</span>
      </div>
      {!compact && split && <div className="price-main second"><span key={quote.perLong} className="price-num pulse">{fmtPrice(quote.perLong!)}</span><span>Euro pro Langvideo</span></div>}
      {!compact && !bedarf && quote.monthly !== null && <p className="price-sub">Im Monat: {fmt(quote.monthly - cons)} Euro</p>}
      {!compact && cons > 0 && <p className="price-sub">plus {fmt(cons)} Euro pro Monat Monatliche Beratung</p>}
      {!compact && !bedarf && quote.firstMonth && <p className="price-first">Erster Monat: {fmt(quote.firstMonth.monthly)} Euro</p>}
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
  const bedarf = ctx.sel.billing === "bedarf";
  const u = key ? units[key] : { short: 0, long: 0 }, r = ref ? units[ref] : undefined;
  if (!u) return { price: "" };
  const parts: string[] = [], lines: PLine[] = [];
  const one = (v: number, base: number | undefined, name: string) => { const raw = v - (base ?? 0), d = Math.abs(raw) < 0.005 ? 0 : Math.sign(raw) * Math.max(1, Math.round(Math.abs(raw))); if (d !== 0) { parts.push(`${signed(d)} € pro ${name}`); lines.push({ amt: `${signed(d)} €`, unit: name }); } };
  if (shortOn) one(u.short, r?.short, longOn ? "Kurzvideo" : "Video");
  if (longOn) one(u.long, r?.long, longOn && shortOn ? "Langvideo" : "Video");
  const month = Math.round((deltas[key] ?? 0) - (ref ? deltas[ref] ?? 0 : 0));
  return { price: parts.length ? parts.join(", ") : "ohne Aufpreis", lines: shortOn && longOn ? lines : undefined, sub: month !== 0 && !bedarf ? `${signed(month)} € im Monat` : undefined };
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
      <div className="sw-list" style={{ marginTop: 6 }}>
        <Row dabei={d} role="switch" on={sel.color} title={t("k_color_t")} info={t("k_color_i")} {...priceOf(ctx, "color")} onClick={() => change("color", !sel.color, { color: !sel.color })} />
      </div>
    </>
  );
}

function ImageStep(ctx: Ctx) {
  const { sel, change, longOn, units, t } = ctx;
  return (
    <>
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

function DeliveryStep(ctx: Ctx & { personal: "preis" | "menge" | "whiteLabel" | null; calHref: string }) {
  const { sel, deltas, change, longOn, t, personal, calHref } = ctx;
  const d = t("k_dabei");
  const sw = (key: "publish" | "clips" | "express", tk: string) => (
    <Row dabei={d} role="switch" on={sel[key]} title={t(`k_${tk}_t`)} info={t(`k_${tk}_i`)} {...priceOf(ctx, key)} onClick={() => change(key, !sel[key], { [key]: !sel[key] })} />
  );
  return (
    <>
      <div className="sw-list" style={{ marginTop: 6 }}>
        {sw("publish", "pub2")}
        {longOn && sw("clips", "clips")}
        {sw("express", "exp2")}
        {sel.billing !== "bedarf" && <Row dabei={d} role="switch" on={sel.consulting} title={t("k_cons2_t")} info={t("k_cons2_i")} price={`+${num(deltas.consulting ?? 0)} € pro Monat`} onClick={() => change("consulting", !sel.consulting, { consulting: !sel.consulting })} />}
      </div>
      {personal && <PersonalBox t={t} reason={personal} href={calHref} ort="lieferung" />}
    </>
  );
}

/** Hervorgehobenes persönliches Angebot (Cal.com). Meldet beim Erscheinen einmal, warum. */
function PersonalBox({ t, reason, href, ort }: { t: T; reason: "preis" | "menge" | "whiteLabel"; href: string; ort: string }) {
  useEffect(() => { evt("calBoxShown", { grund: reason, ort }); }, [reason, ort]);
  return (
    <div className="callout personal" role="note">
      <p style={{ margin: 0 }}><b>{t("k_personal_t")}</b></p>
      <p style={{ margin: "4px 0 10px" }}>{t("k_personal_i")}</p>
      <TrackLink className="btn" href={href} newTab name="calClick" data={{ ort }}>{t("k_personal_btn")}</TrackLink>
    </div>
  );
}

/* ---------------------------------------------------------------- Ergebnis */

function ResultStep({ offer, t, cat, sel, quote, ui, cid }: { offer: Props["offer"]; t: T; cat: Catalog; sel: SelV3; quote: PublicQuote | null; ui: Props["ui"]; cid: string }) {
  const [form, setForm] = useState({ email: "", name: "", probe: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);
  const set = (k: "email" | "name" | "website") => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const platformLabels = Object.fromEntries(cat.platforms.map((p) => [p.id, p.label]));
  const personal = personalReason(sel, quote, cat.personalOffer);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/request2", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ save: true, selection: sel, trial: form.probe, website: form.website, source: window.location.search, contact: { name: form.name, email: form.email } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Das hat nicht geklappt. Bitte versuch es noch einmal.");
      evt("emailSaveSubmitSuccess", { probe: form.probe, modus: quote?.billing ?? "monat" });
      send({ t: "conf", cid, sel, step: "result", steps: ["result"], monthly: quote?.monthly ?? null, submitted: true, q: window.location.search });
      window.location.href = form.probe ? "/danke?save=1&probe=1&v=3" : "/danke?save=1&v=3";
    } catch (err) {
      evt("emailSaveSubmitError", {});
      setError(err instanceof Error ? err.message : "Das hat nicht geklappt. Bitte versuch es noch einmal.");
      setBusy(false);
    }
  };

  if (!quote) return <p className="step-intro">{t("k_wait")}</p>;
  if (quote.monthly === null) return <p className="callout warn">Ab {eur(cat.minMonthly)} Euro im Monat. Geh einen Schritt zurück und erhöhe die Menge.</p>;

  const bedarf = quote.billing === "bedarf";
  const split = quote.perShort != null && quote.perLong != null;
  const disc = quote.volumeDiscountPct ?? 0;
  const cons = quote.lines.find((l) => l.key === "consulting")?.amount ?? 0;
  const lines = configSummary(sel, quote, platformLabels);
  const waText = `${t("k_wa2_intro")}\n${lines.join("\n")}`;

  return (
    <>
      <div className="summary-total">{bedarf ? "" : `${ui.from} `}{fmtPrice(split ? quote.perShort! : quote.perVideo ?? 0)} Euro pro {split ? "Kurzvideo" : "Video"}</div>
      {split && <div className="summary-total">{fmtPrice(quote.perLong!)} Euro pro Langvideo</div>}
      <p className="group-info" style={{ margin: 0 }}>netto{!bedarf ? `, im Monat ${fmt(quote.monthly - cons)} Euro` : ""}{cons > 0 ? `, plus ${fmt(cons)} Euro pro Monat Monatliche Beratung` : ""}</p>
      {disc > 0 && <p className="callout">Mengenrabatt: {disc} % auf den Schnitt, die Hälfte auf die Extras. Er ist im Preis schon eingerechnet.</p>}
      {quote.firstMonth && !bedarf && <p className="callout">Im ersten Monat zahlst du {fmt(quote.firstMonth.monthly)} Euro statt {fmt(quote.monthly)} Euro{offer ? `, wenn du dich ${offer.frist} entscheidest` : ""}.</p>}
      <p className="price-hint" style={{ fontSize: 15 }}>{sel.white ? t("k_wl_price") : ui.disclaimer}</p>
      <ul className="res-lines">
        {!bedarf && quote.lines.map((l) => <li key={l.key}>{l.label}{l.detail ? ` (${l.detail})` : ""}: {fmt(l.amount)} Euro</li>)}
        {quote.once.map((l) => <li key={l.key}>{l.label}, {l.detail}: {fmt(l.amount)} Euro</li>)}
      </ul>

      {personal && <PersonalBox t={t} reason={personal} href={cat.links.cal} ort="ergebnis" />}

      <form className="probe-form" id="save-form" onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="f-mail">{t("k_save_mail")}</label><input id="f-mail" type="email" autoComplete="email" inputMode="email" required value={form.email} onChange={set("email")} onFocus={() => { if (!focused.current) { focused.current = true; evt("emailFieldFocus", {}); } }} /></div>
        <div className="field"><label htmlFor="f-name">{t("k_save_name")}</label><input id="f-name" autoComplete="name" value={form.name} onChange={set("name")} /></div>
        <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label></div>
        <label className="check">
          <input type="checkbox" checked={form.probe} onChange={(e) => { setForm((f) => ({ ...f, probe: e.target.checked })); evt("probeCheckboxToggle", { an: e.target.checked }); }} />
          <span>{t("k_save_probe")}</span>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? "Wird gesendet …" : t("k_save_btn")}</button>
        <p className="group-info" style={{ margin: "8px 0 0" }}>{t("k_save_line")} · <a href="/datenschutz" target="_blank">{t("k_save_privacy")}</a></p>
      </form>

      <TrackLink className="btn ghost" href={waHref(cat.links.waBase, waText)} newTab name="whatsappClick" data={{ ort: "ergebnis" }}>{t("k_wa2_btn")}</TrackLink>
    </>
  );
}
