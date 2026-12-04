"use client";
import { newId, send } from "@/lib/track";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicConfig } from "@/lib/sanitize";
import type { PublicQuote, Selection, StepId } from "@/lib/types";
import { makeT } from "@/lib/text";
import Sketch from "./Sketch";
import { Chip, Choice, NumberSlider, StepSlider, Stepper, fmt, useCountUp } from "./ui";

type Props = { cfg: PublicConfig; initial: Selection; preview: boolean };
type T = ReturnType<typeof makeT>;

function Burst() {
  const parts = useMemo(
    () => Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const d = 70 + Math.random() * 70;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d - 30, r: Math.random() * 360 };
    }),
    [],
  );
  return (
    <div className="burst" aria-hidden="true">
      {parts.map((p, i) => (
        <i key={i} style={{ ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, ["--r" as string]: `${p.r}deg`, opacity: i % 3 === 0 ? 0.6 : 1 }} />
      ))}
    </div>
  );
}

/** Preisanzeige. In der Seitenleiste groß, am Handy kompakt in der festen Leiste. */
function Price({ quote, loading, disclaimer, compact, t }: { quote: PublicQuote | null; loading: boolean; disclaimer: string; compact?: boolean; t: T }) {
  const target = quote?.monthly ?? null;
  const shown = useCountUp(target);
  const display = shown === null ? null : Number.isInteger(target) ? Math.round(shown) : Math.round(shown * 2) / 2;

  if (!quote) return <p className="price-note">{t("priceLoading")}</p>;
  if (quote.hint) return <p className="price-note">{quote.hint}</p>;

  return (
    <div data-loading={loading}>
      <div className="price-main">
        <span>{t("priceFrom")}</span>
        <span key={target ?? "x"} className="price-num pulse">{display === null ? "" : fmt(display)}</span>
        <span className={compact ? "unit" : undefined}>{t("priceUnit")}</span>
      </div>
      {quote.perVideo !== null && <p className={compact ? "per" : "price-sub"}>{t("pricePerVideo", { amount: fmt(quote.perVideo) })}</p>}
      {quote.firstMonth && !compact && <p className="price-first">{t("priceFirstMonth", { amount: fmt(quote.firstMonth.monthly) })}</p>}
      <p className="price-hint">{disclaimer}</p>
    </div>
  );
}

export default function Configurator({ cfg, initial, preview }: Props) {
  const [sel, setSel] = useState<Selection>(initial);
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [stepId, setStepId] = useState<StepId>(cfg.steps[0]?.id ?? "summary");
  const [reached, setReached] = useState<StepId[]>([cfg.steps[0]?.id ?? "summary"]);
  const [burst, setBurst] = useState(0);
  const [cid] = useState(newId);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const t = useMemo(() => makeT(cfg.ui), [cfg.ui]);

  const patch = useCallback((p: Partial<Selection>) => setSel((s) => ({ ...s, ...p })), []);

  // Welche Schritte sind für diese Auswahl sinnvoll?
  const steps = useMemo(
    () =>
      cfg.steps.filter((s) => {
        const hasKind = sel.kinds.short || sel.kinds.long;
        switch (s.id) {
          case "quantity":
          case "effort": return hasKind;
          case "addons": {
            const a = cfg.addons;
            return a.subtitles.enabled || a.animation.enabled || a.thumbnails.enabled || a.colorGrading.enabled || a.soundDesign.enabled;
          }
          case "publishing": return cfg.publishing.enabled;
          case "consulting": return cfg.consulting.enabled;
          case "delivery": return cfg.delivery.express.enabled;
          default: return true;
        }
      }),
    [cfg, sel.kinds.short, sel.kinds.long],
  );
  const index = Math.max(0, steps.findIndex((s) => s.id === stepId));
  const step = steps[index] ?? steps[0];
  const isLast = index === steps.length - 1;

  // Preis vom Server holen. Kurz verzögert, damit Schieben nicht jede Zahl einzeln abfragt.
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selection: sel, preview }),
          signal: ctrl.signal,
        });
        if (res.ok) setQuote(await res.json());
      } catch { /* Abbruch oder kurzer Netzfehler: letzter Preis bleibt stehen */ }
      finally { if (!ctrl.signal.aborted) setLoading(false); }
    }, 140);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [sel, preview]);

  // Protokoll pro Konfigurator-Sitzung: Auswahl, erreichte Schritte und Preis, kurz verzögert, damit nicht jeder Klick einzeln zählt.
  useEffect(() => {
    if (preview) return;
    const timer = setTimeout(() => send({ t: "conf", cid, sel, step: stepId, steps: reached, monthly: quote?.monthly ?? null, q: window.location.search }), 1500);
    return () => clearTimeout(timer);
  }, [cid, preview, sel, stepId, reached, quote]);

  const videos = (sel.kinds.short ? sel.qtyShort : 0) + (sel.kinds.long ? sel.qtyLong : 0);
  const canNext = step.id === "kinds" ? sel.kinds.short || sel.kinds.long : step.id === "quantity" ? videos > 0 : true;

  const go = (id: StepId, fromNext = false) => {
    setStepId(id);
    setReached((r) => (r.includes(id) ? r : [...r, id]));
    if (fromNext) { setBurst((b) => b + 1); setTimeout(() => setBurst(0), 950); }
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      headingRef.current?.focus({ preventScroll: true });
    });
  };
  const next = () => !isLast && canNext && go(steps[index + 1].id, true);
  const back = () => index > 0 && go(steps[index - 1].id);

  const live = quote?.monthly != null ? `${t("priceFrom")} ${fmt(quote.monthly)} ${t("priceUnit")}` : quote?.hint ?? "";
  const NavButtons = (
    <div className="nav nav-desktop">
      {index > 0 && <button type="button" className="btn ghost" onClick={back}>{t("navBack")}</button>}
      {!isLast && <button type="button" className="btn" disabled={!canNext} onClick={next}>{t("navNext")}</button>}
    </div>
  );

  return (
    <div className="shell">
      {preview && <div className="preview-banner">{t("previewBanner")}</div>}
      <header className="top">
        <div className="top-inner">
          <a className="brand logo-link" href="/" aria-label="ON-Media, zur Startseite"><Logo size={32} /><span>ON-Media</span></a>
          <nav className="timeline" aria-label="Fortschritt">
            {steps.map((s, i) => (
              <button
                key={s.id} type="button" className="clip" aria-label={`${i + 1} / ${steps.length}: ${s.title}`}
                aria-current={i === index ? "step" : undefined}
                data-state={i < index ? "done" : i === index ? "current" : "todo"}
                disabled={!reached.includes(s.id) || i === index}
                onClick={() => go(s.id)}
              />
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>

      <main className="layout">
        <aside className="aside" aria-label="Vorschau und Richtwert">
          <Sketch sel={sel} cfg={cfg} t={t} />
          <div className="price-card desk-only">
            <Price quote={quote} loading={loading} disclaimer={cfg.texts.disclaimer} t={t} />
          </div>
        </aside>

        <section className="stage">
          <div className="step" key={step.id}>
            <h1 className="step-title" ref={headingRef} tabIndex={-1}>{step.title}</h1>
            <p className="step-intro">{step.intro}</p>
            <StepBody
              id={step.id} cfg={cfg} sel={sel} patch={patch} quote={quote} preview={preview} t={t}
              toKinds={() => go("kinds")}
              cid={cid}
            />
            {NavButtons}
          </div>
        </section>
      </main>

      <div className="bar" role="region" aria-label="Dein Richtwert">
        <div className="bar-inner">
          {index > 0 && (
            <button type="button" className="icon-btn" onClick={back} aria-label={t("navBack")}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          )}
          <div className="bar-price"><Price quote={quote} loading={loading} disclaimer={cfg.texts.disclaimer} compact t={t} /></div>
          {isLast ? (
            <button type="button" className="btn" onClick={() => document.getElementById("anfrage")?.scrollIntoView({ behavior: "smooth", block: "start" })}>{cfg.trial.enabled ? t("navToTrial") : t("navToRequest")}</button>
          ) : (
            <button type="button" className="btn" disabled={!canNext} onClick={next}>{t("navNext")}</button>
          )}
        </div>
      </div>

      <div className="sr-only" aria-live="polite">{live}</div>
      {burst > 0 && <Burst key={burst} />}
    </div>
  );
}

/* ---------------------------------------------------------------- Schritte */

export type BodyProps = { id: StepId; cfg: PublicConfig; sel: Selection; patch: (p: Partial<Selection>) => void; quote: PublicQuote | null; preview: boolean; toKinds: () => void; cid?: string; t: T };

export function StepBody(p: BodyProps) {
  switch (p.id) {
    case "kinds": return <KindsStep {...p} />;
    case "quantity": return <QuantityStep {...p} />;
    case "effort": return <EffortStep {...p} />;
    case "addons": return <AddonsStep {...p} />;
    case "publishing": return <PublishingStep {...p} />;
    case "consulting": return <ConsultingStep {...p} />;
    case "onboarding": return <OnboardingStep {...p} />;
    case "delivery": return <DeliveryStep {...p} />;
    case "summary": return <SummaryStep {...p} />;
  }
}

const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

function KindsStep({ cfg, sel, patch, t }: BodyProps) {
  return (
    <>
      <fieldset className="group">
        <legend className="sr-only">Videoformat</legend>
        <div className="choices two">
          {cfg.kinds.short.enabled && (
            <Choice label={cfg.kinds.short.label} info={cfg.kinds.short.info} checked={sel.kinds.short} onChange={(v) => patch({ kinds: { ...sel.kinds, short: v } })} />
          )}
          {cfg.kinds.long.enabled && (
            <Choice label={cfg.kinds.long.label} info={cfg.kinds.long.info} checked={sel.kinds.long} onChange={(v) => patch({ kinds: { ...sel.kinds, long: v } })} />
          )}
        </div>
      </fieldset>
      {cfg.videoTypes.length > 0 && (
        <fieldset className="group">
          <legend>{t("typesTitle")}</legend>
          <p className="group-info">{t("typesInfo")}</p>
          <div className="choices two">
            {cfg.videoTypes.map((t) => (
              <Choice key={t.id} label={t.label} info={t.info} checked={sel.types.includes(t.id)} onChange={() => patch({ types: toggle(sel.types, t.id) })} />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

function QuantityStep({ cfg, sel, patch, t }: BodyProps) {
  const q = cfg.quantity;
  return (
    <div className="card-gap">
      {sel.kinds.short && (
        <div>
          <p className="group-info">{q.shortInfo}</p>
          <NumberSlider label={t("qtyShortLabel")} unit={t("unitPieces")} value={sel.qtyShort} min={q.short.min} max={q.short.max} step={q.short.step} presets={q.short.presets} onChange={(v) => patch({ qtyShort: v })} />
        </div>
      )}
      {sel.kinds.long && (
        <div>
          <p className="group-info">{q.longInfo}</p>
          <NumberSlider label={t("qtyLongLabel")} unit={t("unitPieces")} value={sel.qtyLong} min={q.long.min} max={q.long.max} step={q.long.step} presets={q.long.presets} onChange={(v) => patch({ qtyLong: v })} />
          <div style={{ height: 18 }} />
          <NumberSlider label={t("qtyMinutesLabel")} unit={t("unitMinutes")} value={sel.longMinutes} min={q.longMinutes.min} max={q.longMinutes.max} step={q.longMinutes.step} presets={q.longMinutes.presets} onChange={(v) => patch({ longMinutes: v })} />
        </div>
      )}
    </div>
  );
}

function EffortStep({ cfg, sel, patch, t }: BodyProps) {
  return (
    <div className="card-gap">
      {sel.kinds.short && (
        <fieldset className="group">
          <legend>{t("effortShortTitle")}</legend>
          <StepSlider label={t("effortShortTitle")} levels={cfg.shortEffort} value={sel.effortShort} onChange={(id) => patch({ effortShort: id })} stepText={(n, total) => t("sliderStep", { n, total })} />
        </fieldset>
      )}
      {sel.kinds.long && (
        <fieldset className="group">
          <legend>{t("effortLongTitle")}</legend>
          <StepSlider label={t("effortLongTitle")} levels={cfg.longEffort} value={sel.effortLong} onChange={(id) => patch({ effortLong: id })} stepText={(n, total) => t("sliderStep", { n, total })} />
        </fieldset>
      )}
    </div>
  );
}

function AddonsStep({ cfg, sel, patch, t }: BodyProps) {
  const a = cfg.addons;
  return (
    <div className="card-gap">
      {a.subtitles.enabled && (
        <div className="addon">
          <h2 className="group-title">{a.subtitles.label}</h2>
          <p className="group-info">{a.subtitles.info}</p>
          <StepSlider label={a.subtitles.label} levels={a.subtitles.levels} value={sel.subtitles} onChange={(id) => patch({ subtitles: id })} stepText={(n, total) => t("sliderStep", { n, total })} />
        </div>
      )}
      {a.animation.enabled && (
        <div className="addon">
          <h2 className="group-title">{a.animation.label}</h2>
          <p className="group-info">{a.animation.info}</p>
          <StepSlider label={a.animation.label} levels={a.animation.levels} value={sel.animation} onChange={(id) => patch({ animation: id })} stepText={(n, total) => t("sliderStep", { n, total })} />
        </div>
      )}
      {a.thumbnails.enabled && sel.kinds.short && (
        <div className="addon">
          <h2 className="group-title">{t("thumbShortLabel")}</h2>
          <p className="group-info">{t("thumbShortInfo")}</p>
          <div className="choices">
            <Choice label={t("thumbShortLabel")} checked={sel.thumbShort} onChange={(v) => patch({ thumbShort: v })} />
          </div>
        </div>
      )}
      {a.thumbnails.enabled && sel.kinds.long && (
        <div className="addon">
          <h2 className="group-title">{a.thumbnails.label}</h2>
          <p className="group-info">{a.thumbnails.info} {t("thumbLongInfoSuffix", { max: a.thumbnails.maxPerVideo })}</p>
          <Stepper label={`${a.thumbnails.label} ${t("thumbPerLong")}`} value={sel.thumbnails} min={0} max={a.thumbnails.maxPerVideo} onChange={(v) => patch({ thumbnails: v })} />
        </div>
      )}
      {(a.colorGrading.enabled || a.soundDesign.enabled) && (
        <div className="choices">
          {a.colorGrading.enabled && <Choice label={a.colorGrading.label} info={a.colorGrading.info} checked={sel.colorGrading} onChange={(v) => patch({ colorGrading: v })} />}
          {a.soundDesign.enabled && <Choice label={a.soundDesign.label} info={a.soundDesign.info} checked={sel.soundDesign} onChange={(v) => patch({ soundDesign: v })} />}
        </div>
      )}
    </div>
  );
}

function PublishingStep({ cfg, sel, patch, t }: BodyProps) {
  const p = cfg.publishing;
  return (
    <>
      <div className="choices">
        <Choice label={p.label} info={p.info} checked={sel.publishing} onChange={(v) => patch({ publishing: v })} />
      </div>
      {sel.publishing && p.platforms.length > 0 && (
        <fieldset className="group" style={{ marginTop: 28 }}>
          <legend>{t("platformsTitle")}</legend>
          <p className="group-info">{t("platformsInfo")}</p>
          <div className="chips">
            {p.platforms.map((pl) => (
              <Chip key={pl.id} label={pl.label} on={sel.platforms.includes(pl.id)} onClick={() => patch({ platforms: toggle(sel.platforms, pl.id) })} />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

function ConsultingStep({ cfg, sel, patch, t }: BodyProps) {
  const c = cfg.consulting;
  return (
    <div className="choices">
      <Choice label={c.label} info={`${c.info} ${c.mode === "once" ? t("consultingOnce") : t("consultingMonthly")}`} checked={sel.consulting} onChange={(v) => patch({ consulting: v })} />
    </div>
  );
}

function OnboardingStep({ cfg, sel, patch, t }: BodyProps) {
  const o = cfg.onboarding;
  return (
    <div className="choices">
      <Choice label={o.standardLabel} info={`${o.standardInfo} ${t("alwaysIncluded")}`} checked locked>
        {o.setupFee > 0 && <span className="choice-price">{t("onceFee", { amount: fmt(o.setupFee) })}</span>}
      </Choice>
      {o.extended.enabled && (
        <Choice label={o.extended.label} info={o.extended.info} checked={sel.onboardingExtended} onChange={(v) => patch({ onboardingExtended: v })}>
          {o.extendedFee > 0 && <span className="choice-price">{t("onceFeeExtra", { amount: fmt(o.extendedFee) })}</span>}
        </Choice>
      )}
    </div>
  );
}

function DeliveryStep({ cfg, sel, patch }: BodyProps) {
  const d = cfg.delivery;
  return (
    <div className="choices" role="radiogroup" aria-label={cfg.steps.find((x) => x.id === "delivery")?.title}>
      <Choice mode="radio" label={d.standardLabel} info={d.standardInfo} checked={!sel.express} onChange={() => patch({ express: false })} />
      {d.express.enabled && <Choice mode="radio" label={d.express.label} info={d.express.info} checked={sel.express} onChange={() => patch({ express: true })} />}
    </div>
  );
}

function SummaryStep({ cfg, sel, quote, preview, toKinds, cid, t }: BodyProps) {
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", message: "", consent: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = useCountUp(quote?.monthly ?? null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selection: sel, contact: form, website: form.website, trial: cfg.trial.enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("formError"));
      if (!preview && cid) send({ t: "conf", cid, sel, step: "summary", steps: ["summary"], monthly: quote?.monthly ?? null, submitted: true, q: window.location.search });
      window.location.href = cfg.trial.enabled ? "/danke?probe=1" : "/danke";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("formError"));
      setBusy(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      {!quote ? (
        <p className="step-intro">{t("priceLoading")}</p>
      ) : quote.hint ? (
        <>
          <p className="callout warn">{quote.hint}</p>
          <div className="nav"><button type="button" className="btn ghost" onClick={toKinds}>{t("summaryAdjust")}</button></div>
        </>
      ) : (
        <>
          <p className="group-info">{cfg.texts.summaryIntro}</p>
          <div className="summary-total">{t("priceFrom")} {fmt(total === null ? 0 : Number.isInteger(quote.monthly) ? Math.round(total) : Math.round(total * 2) / 2)} {t("priceUnit").split(" ")[0]}</div>
          <p className="group-info" style={{ margin: 0 }}>{t("summaryPerMonth")}{quote.perVideo !== null ? `, ${t("summaryPerVideo", { amount: fmt(quote.perVideo) })}` : ""}</p>
          <p className="price-hint" style={{ fontSize: 15 }}>{cfg.texts.disclaimer}</p>
          {cfg.trial.enabled && <p className="callout">{t("trialPriceNote")}</p>}

          {quote.firstMonth && (
            <p className="callout">{t("summaryDiscount", { first: fmt(quote.firstMonth.monthly), regular: fmt(quote.monthly!), saving: fmt(quote.firstMonth.saving) })}</p>
          )}

          <ul className="lines">
            <li className="head"><h3>{t("summaryMonthlyTitle")}</h3></li>
            {quote.lines.map((l) => (
              <li key={l.key}>
                <span className="what">{l.label}{l.detail ? <span className="detail">{l.detail}</span> : null}</span>
                <span className="amt">{fmt(l.amount)} Euro</span>
              </li>
            ))}
            <li className="head"><h3>{t("summaryOnceTitle")}</h3></li>
            {quote.once.map((l) => (
              <li key={l.key}>
                <span className="what">{l.label}</span>
                <span className="amt">{fmt(l.amount)} Euro</span>
              </li>
            ))}
          </ul>
          {quote.minTermMonths ? <p className="group-info" style={{ marginTop: 14 }}>{t("summaryMinTerm", { months: quote.minTermMonths })}</p> : null}
          {quote.callLink && (
            <p className="callout">{t("summaryCall")} <a href={quote.callLink} target="_blank" rel="noopener noreferrer">{t("summaryCallLink")}</a></p>
          )}

          <form className="form" id="anfrage" onSubmit={submit} noValidate>
            <h3>{cfg.trial.enabled ? t("trialTitle") : t("formTitle")}</h3>
            <p className="group-info" style={{ margin: 0 }}>{cfg.trial.enabled ? t("trialIntro") : t("formIntro")}</p>
            {cfg.trial.enabled && <p className="group-info" style={{ margin: 0 }}>{cfg.trial.terms}</p>}
            <div className="field"><label htmlFor="f-name">{t("fName")}</label><input id="f-name" autoComplete="name" required value={form.name} onChange={set("name")} /></div>
            <div className="field"><label htmlFor="f-company">{t("fCompany")} <span>{t("fOptional")}</span></label><input id="f-company" autoComplete="organization" value={form.company} onChange={set("company")} /></div>
            <div className="field"><label htmlFor="f-mail">{t("fMail")}</label><input id="f-mail" type="email" autoComplete="email" required value={form.email} onChange={set("email")} /></div>
            <div className="field"><label htmlFor="f-phone">{t("fPhone")} <span>{t("fOptional")}</span></label><input id="f-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} /></div>
            <div className="field"><label htmlFor="f-msg">{t("fMessage")} <span>{t("fOptional")}</span></label><textarea id="f-msg" value={form.message} onChange={set("message")} /></div>
            <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label></div>
            <label className="check">
              <input type="checkbox" checked={form.consent} onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))} />
              <span>{cfg.texts.consent.split("Datenschutzerklärung")[0]}<a href="/datenschutz" target="_blank">Datenschutzerklärung</a>{cfg.texts.consent.split("Datenschutzerklärung")[1] ?? "."}</span>
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="nav" style={{ marginTop: 6 }}>
              <button type="submit" className="btn" disabled={busy || preview}>{busy ? t("formSending") : preview ? t("formPreview") : cfg.trial.enabled ? t("trialSubmit") : t("formSubmit")}</button>
            </div>
          </form>
        </>
      )}
      <p className="group-info" style={{ marginTop: 22 }}>{cfg.texts.customTitle} <a href="/individuelle-anfrage">{t("customLinkText")}</a></p>
    </>
  );
}

