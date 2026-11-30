"use client";
import { useEffect, useMemo, useState } from "react";
import type { Customer } from "@/lib/customers";
import type { Terms } from "@/lib/site";
import type { Provider } from "@/lib/portal-settings";
import { earliestDelivery } from "@/lib/delivery";
import { today } from "@/lib/contract-dates";

/** Formular zum Einreichen eines Videos. Prüft vorab freundlich, der Server prüft alles noch einmal. */

type L = Record<string, string>;
const f = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const de = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

export type FormValues = { title: string; rawUrl: string; rawPassword: string; briefing: string; wishDate: string; refs: string; format: string; platform: string; targetMinutes: string; extras: string[]; assets: string; express: boolean };
export const EMPTY: FormValues = { title: "", rawUrl: "", rawPassword: "", briefing: "", wishDate: "", refs: "", format: "", platform: "", targetMinutes: "", extras: [], assets: "", express: false };

type Template = { id: string; name: string; fields: Record<string, unknown> };
const PLATFORMS = ["reel", "short", "tiktok", "youtube", "other"];
const EXTRAS = ["subtitles", "animation", "thumbnail", "publishing"] as const;

/** Vorlage oder frühere Einreichung in Formularwerte umsetzen. */
export const toValues = (x: Record<string, any>): Partial<FormValues> => ({
  briefing: x.briefing ?? "", refs: Array.isArray(x.refs) ? x.refs.join("\n") : "", format: x.format ?? "", platform: x.platform ?? "",
  targetMinutes: x.targetMinutes ? String(x.targetMinutes) : "", extras: Array.isArray(x.extras) ? x.extras : [], assets: x.assets ?? "",
});

export default function SubmitForm({ L, customer, providers, required, terms, initial, onDone }: {
  L: L; customer: Pick<Customer, "allowExpress" | "selection">; providers: Provider[]; required: Record<string, boolean>; terms: Terms; initial?: Partial<FormValues>; onDone: (estimated: string) => void;
}) {
  const [v, setV] = useState<FormValues>({ ...EMPTY, ...initial });
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tplName, setTplName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((x) => ({ ...x, [k]: val }));

  const loadTemplates = () => fetch("/api/portal/templates").then((r) => r.json()).then((d) => setTemplates(d.templates ?? [])).catch(() => undefined);
  useEffect(() => { loadTemplates(); }, []);

  const s = customer.selection;
  const booked: Record<(typeof EXTRAS)[number], boolean> = { subtitles: s.subtitles !== "none", animation: s.animation !== "none", thumbnail: s.thumbShort || s.thumbnails > 0, publishing: s.publishing };
  const host = (() => { try { return new URL(v.rawUrl.trim()).hostname.toLowerCase(); } catch { return ""; } })();
  const provider = host ? providers.find((p) => p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) : undefined;
  const minutes = Number(v.targetMinutes) || undefined;
  const earliest = useMemo(() => earliestDelivery(terms, { format: v.format === "long" ? "long" : "short", minutes, express: v.express }, today()), [terms, v.format, minutes, v.express]);
  const early = v.wishDate && v.wishDate < earliest;
  const req = (k: string) => (required[k] ? "" : ` (${L.sOptional})`);

  const body = () => ({ ...v, refs: v.refs.split("\n").map((x) => x.trim()).filter(Boolean), targetMinutes: v.targetMinutes === "" ? null : Number(v.targetMinutes) });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const res = await fetch("/api/portal/videos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body()) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) onDone(data.video.estimatedDone); else setErr({ text: data.error ?? "Das hat nicht geklappt.", field: data.field });
  };
  const saveTemplate = async () => {
    const res = await fetch("/api/portal/templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: tplName, fields: body() }) });
    if (res.ok) { setTplName(""); setSaved(true); loadTemplates(); setTimeout(() => setSaved(false), 2000); } else setErr({ text: (await res.json().catch(() => ({}))).error ?? "Das hat nicht geklappt." });
  };
  const removeTemplate = async (id: string) => { await fetch(`/api/portal/templates?id=${id}`, { method: "DELETE" }); loadTemplates(); };
  const fieldErr = (k: string) => err?.field === k && <p className="error" role="alert">{err.text}</p>;

  return (
    <form className="sf" onSubmit={submit} noValidate>
      {templates.length > 0 && (
        <div className="sf-tpl">
          <label className="f"><span>{L.sTemplates}</span>
            <select value="" onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) setV((x) => ({ ...x, ...toValues(t.fields) })); }}>
              <option value="">{L.sTplNone}</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select></label>
          <div className="sf-tpl-del">{templates.map((t) => <button type="button" key={t.id} className="btn ghost small" onClick={() => removeTemplate(t.id)} aria-label={`${L.sTplDelete}: ${t.name}`}>{t.name} ✕</button>)}</div>
        </div>
      )}

      <div className="field"><label htmlFor="sf-title">{L.sFTitle}</label>
        <input id="sf-title" required maxLength={120} value={v.title} onChange={(e) => set("title", e.target.value)} aria-describedby="sf-title-h" /><small id="sf-title-h">{L.sFTitleHelp}</small>{fieldErr("title")}</div>

      <div className="field"><label htmlFor="sf-url">{L.sFLink}</label>
        <input id="sf-url" type="url" inputMode="url" required placeholder="https://" value={v.rawUrl} onChange={(e) => set("rawUrl", e.target.value)} aria-describedby="sf-url-h" />
        <small id="sf-url-h">{L.sFLinkHelp}</small>
        {v.rawUrl.trim() && <small className="sf-prov" data-ok={Boolean(provider)}>{provider ? f(L.sFProvider, { name: provider.name }) : L.sFProviderNo}</small>}{fieldErr("rawUrl")}</div>
      <div className="field"><label htmlFor="sf-pw">{L.sFLinkPw}</label><input id="sf-pw" autoComplete="off" maxLength={100} value={v.rawPassword} onChange={(e) => set("rawPassword", e.target.value)} /></div>

      <div className="field"><label htmlFor="sf-brief">{L.sFBrief}</label>
        <textarea id="sf-brief" required rows={6} maxLength={4000} placeholder={L.sFBriefPh} value={v.briefing} onChange={(e) => set("briefing", e.target.value)} aria-describedby="sf-brief-h" /><small id="sf-brief-h">{L.sFBriefHelp}</small>{fieldErr("briefing")}</div>
      <ul className="sf-check" aria-label={L.sCheck}><li><b>{L.sCheck}</b></li><li>{L.sCheck1}</li><li>{L.sCheck2}</li><li>{L.sCheck3}</li></ul>

      <div className="grid">
        <div className="field"><label htmlFor="sf-format">{L.sFFormat}{req("format")}</label>
          <select id="sf-format" value={v.format} onChange={(e) => set("format", e.target.value)}><option value="">-</option><option value="short">{L.sFShort}</option><option value="long">{L.sFLong}</option></select>{fieldErr("format")}</div>
        <div className="field"><label htmlFor="sf-plat">{L.sFPlatform}{req("platform")}</label>
          <select id="sf-plat" value={v.platform} onChange={(e) => set("platform", e.target.value)}><option value="">-</option>{PLATFORMS.map((p) => <option key={p} value={p}>{L[`plat${p[0].toUpperCase()}${p.slice(1)}`]}</option>)}</select>{fieldErr("platform")}</div>
        <div className="field"><label htmlFor="sf-min">{L.sFMinutes}{req("targetMinutes")}</label>
          <input id="sf-min" inputMode="numeric" value={v.targetMinutes} onChange={(e) => set("targetMinutes", e.target.value.replace(/\D/g, "").slice(0, 3))} />{fieldErr("targetMinutes")}</div>
        <div className="field"><label htmlFor="sf-wish">{L.sFWish}{req("wishDate")}</label>
          <input id="sf-wish" type="date" min={today()} value={v.wishDate} onChange={(e) => set("wishDate", e.target.value)} />{fieldErr("wishDate")}</div>
      </div>
      <p className={early ? "callout warn" : "fine"} role={early ? "status" : undefined}>{early ? f(L.sFEarlyWarn, { date: de(earliest) }) : f(L.sFEarliest, { date: de(earliest) })}</p>

      <div className="field"><label htmlFor="sf-refs">{L.sFRefs}{req("refs")}</label>
        <textarea id="sf-refs" rows={3} value={v.refs} onChange={(e) => set("refs", e.target.value)} aria-describedby="sf-refs-h" /><small id="sf-refs-h">{L.sFRefsHelp}</small>{fieldErr("refs")}</div>

      {EXTRAS.some((x) => booked[x]) && (
        <fieldset className="field sf-extras"><legend>{L.sFExtras}</legend>
          {EXTRAS.filter((x) => booked[x]).map((x) => (
            <label key={x} className="check"><input type="checkbox" checked={v.extras.includes(x)} onChange={(e) => set("extras", e.target.checked ? [...v.extras, x] : v.extras.filter((y) => y !== x))} /><span>{L[`ex${x[0].toUpperCase()}${x.slice(1)}`]}</span></label>
          ))}{fieldErr("extras")}
        </fieldset>
      )}
      <div className="field"><label htmlFor="sf-assets">{L.sFAssets}{req("assets")}</label>
        <input id="sf-assets" maxLength={500} value={v.assets} onChange={(e) => set("assets", e.target.value)} aria-describedby="sf-assets-h" /><small id="sf-assets-h">{L.sFAssetsHelp}</small>{fieldErr("assets")}</div>
      {customer.allowExpress && <label className="check"><input type="checkbox" checked={v.express} onChange={(e) => set("express", e.target.checked)} /><span>{f(L.sFExpress, { hours: terms.expressHours })}</span></label>}

      {err && !err.field && <p className="error" role="alert">{err.text}</p>}
      <div className="cta-row"><button className="btn" disabled={busy}>{busy ? L.sSending : L.sSubmit}</button></div>

      <div className="sf-save">
        <input aria-label={L.sTplName} placeholder={L.sTplName} value={tplName} maxLength={60} onChange={(e) => setTplName(e.target.value)} />
        <button type="button" className="btn ghost small" disabled={!tplName.trim()} onClick={saveTemplate}>{saved ? L.aSaved : L.sTplSave}</button>
      </div>
    </form>
  );
}
