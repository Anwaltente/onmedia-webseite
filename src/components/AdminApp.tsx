"use client";
import { fieldName, flattenTexts, groupOf } from "@/lib/new-texts";
import AdminAnalytics from "./AdminAnalytics";
import AdminKonfiguratorV2 from "./AdminKonfiguratorV2";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { Config, InternalQuote, Level, Option, Selection } from "@/lib/types";
import { LABEL_DEFS, type InstaChannel } from "@/lib/site";
import PortalAdmin from "@/components/portal/PortalAdmin";

/*
 * Admin-Panel. Wichtig: Diese Datei importiert bewusst keine Seed-Werte und keine Preislogik.
 * Alles, was Einkauf und Marge betrifft, kommt nur über die geschützten Admin-Schnittstellen.
 */

type Path = (string | number)[];
type Req = {
  id: string; kind: string; createdAt: string; status: string;
  contact: { name: string; company: string; email: string; phone: string; message: string };
  selection?: Selection; quote?: InternalQuote; note?: string; trial?: boolean;
  v2?: { billing?: "monat" | "bedarf"; perVideo?: number | null; estimate?: number | null; markupPct?: number | null };
};

const STATUSES = ["neu", "in Arbeit", "angenommen", "abgelehnt"];
const eur = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 2 })} Euro`;

async function api<T = any>(url: string, method = "GET", body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data: data as T };
}

const getAt = (obj: any, path: Path) => path.reduce((o, k) => (o == null ? o : o[k]), obj);
function setAt<T>(obj: T, path: Path, value: unknown): T {
  const copy: any = structuredClone(obj);
  let o = copy;
  path.slice(0, -1).forEach((k) => (o = o[k]));
  o[path[path.length - 1]] = value;
  return copy;
}

/* ------------------------------------------------------------ Hauptkomponente */

export default function AdminApp({ authed: initialAuthed, configured }: { authed: boolean; configured: boolean }) {
  const [authed, setAuthed] = useState(initialAuthed);
  if (!authed) return <Login configured={configured} onDone={() => setAuthed(true)} />;
  return <Panel onLogout={() => setAuthed(false)} />;
}

function Login({ configured, onDone }: { configured: boolean; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/admin/login", "POST", { password: pw });
    setBusy(false);
    if (r.ok) onDone();
    else setErr((r.data as any).error ?? "Anmeldung nicht möglich.");
  };
  return (
    <main className="page admin" style={{ maxWidth: 420 }}>
      <h1>Admin</h1>
      <p>ON Media Konfigurator</p>
      {!configured && <p className="callout warn">Es ist noch kein Passwort eingerichtet. Siehe README, Abschnitt Admin Passwort.</p>}
      <form onSubmit={submit} className="panel">
        <label className="f"><span>Passwort</span><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <div className="row" style={{ marginTop: 12 }}><button className="btn" type="submit" disabled={busy || !pw}>{busy ? "Prüfe …" : "Anmelden"}</button></div>
      </form>
    </main>
  );
}

type Tab = "site" | "config" | "v2" | "sim" | "requests" | "customers" | "stats" | "versions";

function Panel({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("site");
  const [cfg, setCfg] = useState<Config | null>(null);
  const [published, setPublished] = useState<Config | null>(null);
  const [defSel, setDefSel] = useState<Selection | null>(null);
  const [version, setVersion] = useState(0);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    const r = await api("/api/admin/config");
    if (r.status === 401) return onLogout();
    if (r.ok) {
      setCfg(r.data.draft); setPublished(r.data.published); setDefSel(r.data.defaultSelection); setVersion(r.data.currentVersion); setDirty(false);
    }
  }, [onLogout]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const say = (text: string, bad = false) => { setMsg({ text, bad }); if (!bad) setTimeout(() => setMsg(null), 4000); };

  const save = async (): Promise<boolean> => {
    if (!cfg) return false;
    const r = await api("/api/admin/config", "PUT", { config: cfg });
    if (!r.ok) { say((r.data as any).error ?? "Speichern nicht möglich.", true); return false; }
    setCfg((r.data as any).config); setDirty(false); say("Entwurf gespeichert.");
    return true;
  };
  const doPublish = async () => {
    if (!(await save())) return;
    const r = await api("/api/admin/publish", "POST", {});
    if (!r.ok) return say((r.data as any).error ?? "Veröffentlichen nicht möglich.", true);
    say(`Veröffentlicht als Version ${(r.data as any).version}.`);
    load();
  };
  const logout = async () => { await api("/api/admin/logout", "POST", {}); onLogout(); };

  const set = (path: Path, value: unknown) => { setCfg((c) => (c ? setAt(c, path, value) : c)); setDirty(true); };

  if (!cfg) return <main className="admin"><p>Lade …</p></main>;
  const differs = JSON.stringify(cfg) !== JSON.stringify(published);

  return (
    <main className="admin">
      <div className="bar-top">
        <div>
          <h1>ON Media Admin</h1>
          <small>Version live: {version || "Seed (noch nichts veröffentlicht)"}{differs ? ", Entwurf weicht ab" : ""}</small>
        </div>
        <div className="row">
          <a className="btn ghost" href="/?preview=1" target="_blank" rel="noopener noreferrer">Vorschau-Webseite</a>
          <a className="btn ghost" href="/konfigurator?preview=1" target="_blank" rel="noopener noreferrer">Vorschau-Konfigurator</a>
          <button className="btn ghost" onClick={save}>Entwurf speichern</button>
          <button className="btn" onClick={doPublish}>Veröffentlichen</button>
          <button className="btn ghost" onClick={logout}>Abmelden</button>
        </div>
      </div>
      {msg && <p className={`msg ${msg.bad ? "error" : "ok"}`} role="status">{msg.text}</p>}
      <div className="tabs" role="tablist">
        {([["site", "Webseite"], ["config", "Konfigurator"], ["v2", "Konfigurator V3"], ["sim", "Preis-Simulator"], ["requests", "Anfragen"], ["customers", "Kunden"], ["stats", "Statistik"], ["versions", "Versionen"]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {tab === "site" && <SiteEditor cfg={cfg} set={set} />}
      {tab === "config" && <ConfigEditor cfg={cfg} set={set} replace={(c) => { setCfg(c); setDirty(true); }} />}
      {tab === "v2" && <AdminKonfiguratorV2 />}
      {tab === "sim" && defSel && <Simulator cfg={cfg} defSel={defSel} dirty={dirty} />}
      {tab === "requests" && <Requests />}
      {tab === "customers" && <PortalAdmin cfg={cfg} L={cfg.site.labels} />}
      {tab === "stats" && <AdminAnalytics />}
      {tab === "versions" && <Versions onRestored={() => { say("Version zurückgesetzt und veröffentlicht."); load(); }} />}
    </main>
  );
}

/* ------------------------------------------------------------ Bausteine */

type SetFn = (path: Path, value: unknown) => void;

function Txt({ cfg, set, path, label, area, hint }: { cfg: Config; set: SetFn; path: Path; label: string; area?: boolean; hint?: string }) {
  const v = (getAt(cfg, path) ?? "") as string;
  return (
    <label className="f"><span>{label}</span>
      {area ? <textarea value={v} onChange={(e) => set(path, e.target.value)} /> : <input type="text" value={v} onChange={(e) => set(path, e.target.value)} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Num({ cfg, set, path, label, hint, optional }: { cfg: Config; set: SetFn; path: Path; label: string; hint?: string; optional?: boolean }) {
  const raw = getAt(cfg, path);
  return (
    <label className="f"><span>{label}</span>
      <input type="number" step="any" min={0} value={raw === undefined || raw === null ? "" : String(raw)}
        onChange={(e) => {
          const t = e.target.value;
          if (t === "") return set(path, optional ? undefined : 0);
          const n = Number(t);
          if (Number.isFinite(n)) set(path, n);
        }} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Chk({ cfg, set, path, label }: { cfg: Config; set: SetFn; path: Path; label: string }) {
  return (
    <label className="row" style={{ minHeight: 42 }}>
      <input type="checkbox" style={{ width: 22, height: 22 }} checked={Boolean(getAt(cfg, path))} onChange={(e) => set(path, e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

const move = <T,>(arr: T[], i: number, d: number): T[] => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
};

function Order({ i, len, onMove, onRemove }: { i: number; len: number; onMove: (d: number) => void; onRemove?: () => void }) {
  return (
    <div className="tools-r">
      <button className="mini" aria-label="nach oben" disabled={i === 0} onClick={() => onMove(-1)}>↑</button>
      <button className="mini" aria-label="nach unten" disabled={i === len - 1} onClick={() => onMove(1)}>↓</button>
      {onRemove && <button className="mini" aria-label="entfernen" onClick={onRemove}>✕</button>}
    </div>
  );
}

function LevelsEditor({ cfg, set, path, title, unit }: { cfg: Config; set: SetFn; path: Path; title: string; unit: string }) {
  const levels = getAt(cfg, path) as Level[];
  return (
    <div className="panel">
      <h2>{title}</h2>
      {levels.map((l, i) => (
        <div key={i} className={`item ${l.enabled ? "" : "off"}`}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <Chk cfg={cfg} set={set} path={[...path, i, "enabled"]} label="Sichtbar" />
            <Order i={i} len={levels.length} onMove={(d) => set(path, move(levels, i, d))} onRemove={levels.length > 1 ? () => set(path, levels.filter((_, x) => x !== i)) : undefined} />
          </div>
          <div className="grid">
            <Txt cfg={cfg} set={set} path={[...path, i, "label"]} label="Name" />
            <Txt cfg={cfg} set={set} path={[...path, i, "id"]} label="ID" hint="Nur Kleinbuchstaben, eindeutig" />
            <Num cfg={cfg} set={set} path={[...path, i, "cost"]} label={`Einkauf (${unit})`} />
            <Num cfg={cfg} set={set} path={[...path, i, "marginPct"]} label="Eigene Marge in Prozent" optional hint="Leer lassen = Margentabelle" />
          </div>
          <div style={{ marginTop: 10 }}><Txt cfg={cfg} set={set} path={[...path, i, "example"]} label="Beispiel in einem Satz" area /></div>
        </div>
      ))}
      <button className="btn ghost" onClick={() => set(path, [...levels, { id: `stufe-${levels.length + 1}`, label: "neue Stufe", example: "", cost: 0, enabled: true } as Level])}>Stufe hinzufügen</button>
    </div>
  );
}

function OptionsEditor({ cfg, set, path, title }: { cfg: Config; set: SetFn; path: Path; title: string }) {
  const opts = getAt(cfg, path) as Option[];
  return (
    <div className="panel">
      <h2>{title}</h2>
      {opts.map((o, i) => (
        <div key={i} className={`item ${o.enabled ? "" : "off"}`}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <Chk cfg={cfg} set={set} path={[...path, i, "enabled"]} label="Sichtbar" />
            <Order i={i} len={opts.length} onMove={(d) => set(path, move(opts, i, d))} onRemove={() => set(path, opts.filter((_, x) => x !== i))} />
          </div>
          <div className="grid">
            <Txt cfg={cfg} set={set} path={[...path, i, "label"]} label="Name" />
            <Txt cfg={cfg} set={set} path={[...path, i, "id"]} label="ID" />
          </div>
          <div style={{ marginTop: 10 }}><Txt cfg={cfg} set={set} path={[...path, i, "info"]} label="Erklärung" area /></div>
        </div>
      ))}
      <button className="btn ghost" onClick={() => set(path, [...opts, { id: `option-${opts.length + 1}`, label: "Neue Option", info: "", enabled: true }])}>Option hinzufügen</button>
    </div>
  );
}

/* ------------------------------------------------------------ Konfigurationseditor */

const SECTIONS = [
  ["steps", "Schritte"], ["options", "Optionen"], ["effort", "Aufwand"], ["addons", "Zusätze"], ["flow", "Onboarding und Lieferung"],
  ["rules", "Regeln"], ["margins", "Margentabelle"], ["texts", "Texte"], ["labels", "Beschriftungen"], ["json", "Erweitert"],
] as const;


/** Alle weiteren Beschriftungen der Oberfläche: Schlüssel, Gruppe, Beschreibung. Platzhalter wie {amount} bleiben stehen. */
const UI_FIELDS: [string, string, string][] = [
  ["navNext", "Knöpfe", "Weiter-Knopf"],
  ["navBack", "Knöpfe", "Zurück-Knopf"],
  ["navToRequest", "Knöpfe", "Knopf auf dem Handy in der Zusammenfassung"],
  ["formSubmit", "Knöpfe", "Absenden-Knopf"],
  ["formSending", "Knöpfe", "Absenden-Knopf während des Sendens"],
  ["formPreview", "Knöpfe", "Absenden-Knopf im Vorschau-Modus"],
  ["summaryAdjust", "Knöpfe", "Knopf, wenn noch kein Preis angezeigt wird"],
  ["priceFrom", "Preisanzeige", "Wort vor dem Preis"],
  ["priceUnit", "Preisanzeige", "Einheit hinter dem Preis"],
  ["pricePerVideo", "Preisanzeige", "Preis pro Video. {amount} = Betrag"],
  ["priceFirstMonth", "Preisanzeige", "Startrabatt-Hinweis. {amount} = Betrag"],
  ["priceLoading", "Preisanzeige", "Text beim Rechnen"],
  ["previewBanner", "Preisanzeige", "Hinweis oben im Vorschau-Modus"],
  ["typesTitle", "Schritt Auswahl", "Überschrift Videoarten"],
  ["typesInfo", "Schritt Auswahl", "Erklärung Videoarten"],
  ["qtyShortLabel", "Schritt Menge", "Regler Kurzvideos"],
  ["qtyLongLabel", "Schritt Menge", "Regler Langvideos"],
  ["qtyMinutesLabel", "Schritt Menge", "Regler Länge"],
  ["unitPieces", "Schritt Menge", "Einheit Anzahl"],
  ["unitMinutes", "Schritt Menge", "Einheit Länge"],
  ["effortShortTitle", "Schritt Aufwand", "Titel Kurzvideos"],
  ["effortLongTitle", "Schritt Aufwand", "Titel Langvideos"],
  ["platformsTitle", "Weitere Schritte", "Überschrift Kanäle"],
  ["platformsInfo", "Weitere Schritte", "Erklärung Kanäle"],
  ["consultingOnce", "Weitere Schritte", "Zusatz bei einmaliger Beratung"],
  ["consultingMonthly", "Weitere Schritte", "Zusatz bei monatlicher Beratung"],
  ["alwaysIncluded", "Weitere Schritte", "Zusatz beim Standard-Onboarding"],
  ["summaryPerMonth", "Zusammenfassung", "pro Monat"],
  ["summaryPerVideo", "Zusammenfassung", "Preis pro Video. {amount} = Betrag"],
  ["summaryDiscount", "Zusammenfassung", "Startrabatt. {first}, {regular}, {saving}"],
  ["summaryMonthlyTitle", "Zusammenfassung", "Überschrift monatliche Posten"],
  ["summaryOnceTitle", "Zusammenfassung", "Überschrift einmalige Posten"],
  ["summaryMinTerm", "Zusammenfassung", "Mindestlaufzeit. {months} = Monate"],
  ["summaryCall", "Zusammenfassung", "Hinweis zum Terminlink"],
  ["summaryCallLink", "Zusammenfassung", "Text des Terminlinks"],
  ["customLinkText", "Zusammenfassung", "Link zur individuellen Anfrage"],
  ["lineEditShort", "Posten in der Zusammenfassung", "Kurzvideo-Schnitt"],
  ["lineEditLong", "Posten in der Zusammenfassung", "Langvideo-Schnitt"],
  ["lineEditShortDetail", "Posten in der Zusammenfassung", "Detail Kurzvideos. {count}, {level}"],
  ["lineEditLongDetail", "Posten in der Zusammenfassung", "Detail Langvideos. {count}, {minutes}, {level}"],
  ["lineThumbsDetail", "Posten in der Zusammenfassung", "Detail Vorschaubilder. {count}"],
  ["linePublishing", "Posten in der Zusammenfassung", "Veröffentlichung"],
  ["lineConsulting", "Posten in der Zusammenfassung", "Beratung"],
  ["lineOnboardingExt", "Posten in der Zusammenfassung", "Erweitertes Onboarding"],
  ["lineSetup", "Posten in der Zusammenfassung", "Einrichtung"],
  ["lineOnce", "Posten in der Zusammenfassung", "Wort für einmalig"],
  ["lineMonthly", "Posten in der Zusammenfassung", "Wort für monatlich"],
  ["formTitle", "Formular", "Überschrift"],
  ["formIntro", "Formular", "Einleitung"],
  ["fName", "Formular", "Feld Name"],
  ["fCompany", "Formular", "Feld Firma"],
  ["fMail", "Formular", "Feld Mail"],
  ["fPhone", "Formular", "Feld Telefon"],
  ["fMessage", "Formular", "Feld Nachricht"],
  ["fOptional", "Formular", "Zusatz bei optionalen Feldern"],
  ["formError", "Formular", "Allgemeine Fehlermeldung"],
  ["customMessageLabel", "Individuelle Anfrage", "Feld Was brauchst du"],
  ["useConfiguratorInstead", "Individuelle Anfrage", "Link zurück zum Konfigurator"],
  ["backToConfigurator", "Danke-Seite", "Link zurück zum Konfigurator"],
  ["legendEffort", "Skizze", "Aufwand"],
  ["legendShort", "Skizze", "Kurz"],
  ["legendLong", "Skizze", "Lang"],
  ["legendCuts", "Skizze", "Schnitte unter der Zeitleiste. {count}"],
  ["legendThumbs", "Skizze", "Vorschaubilder"],
  ["legendUpload", "Skizze", "Upload"],
  ["legendChannel", "Skizze", "Kanal (Einzahl)"],
  ["legendChannels", "Skizze", "Kanäle (Mehrzahl)"],
];

function ConfigEditor({ cfg, set, replace }: { cfg: Config; set: SetFn; replace: (c: Config) => void }) {
  const [sec, setSec] = useState<(typeof SECTIONS)[number][0]>("steps");
  const P = { cfg, set };
  const a = cfg.addons;
  return (
    <>
      <div className="tabs">
        {SECTIONS.map(([id, label]) => <button key={id} className="tab" aria-selected={sec === id} onClick={() => setSec(id)}>{label}</button>)}
      </div>

      {sec === "steps" && (
        <div className="panel">
          <h2>Schritte</h2>
          <p>Reihenfolge, Texte und Sichtbarkeit. Die Zusammenfassung bleibt immer aktiv.</p>
          {cfg.steps.map((s, i) => (
            <div key={s.id} className={`item ${s.enabled ? "" : "off"}`}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                {s.id === "summary" ? <span className="pill">immer aktiv</span> : <Chk {...P} path={["steps", i, "enabled"]} label="Sichtbar" />}
                <Order i={i} len={cfg.steps.length} onMove={(d) => set(["steps"], move(cfg.steps, i, d))} />
              </div>
              <div className="grid">
                <Txt {...P} path={["steps", i, "title"]} label={`Titel (${s.id})`} />
                <Txt {...P} path={["steps", i, "intro"]} label="Einleitung" area />
              </div>
            </div>
          ))}
        </div>
      )}

      {sec === "options" && (
        <>
          <div className="panel">
            <h2>Videoformate</h2>
            {(["short", "long"] as const).map((k) => (
              <div key={k} className="item">
                <Chk {...P} path={["kinds", k, "enabled"]} label="Sichtbar" />
                <div className="grid"><Txt {...P} path={["kinds", k, "label"]} label="Name" /><Txt {...P} path={["kinds", k, "info"]} label="Erklärung" area /></div>
              </div>
            ))}
          </div>
          <OptionsEditor {...P} path={["videoTypes"]} title="Videoarten" />
          <div className="panel">
            <h2>Mengen</h2>
            {(["short", "long", "longMinutes"] as const).map((k) => (
              <div key={k} className="item">
                <h3>{k === "short" ? "Kurzvideos pro Monat" : k === "long" ? "Langvideos pro Monat" : "Länge Langvideo in Minuten"}</h3>
                <div className="grid">
                  <Num {...P} path={["quantity", k, "min"]} label="Minimum" /><Num {...P} path={["quantity", k, "max"]} label="Maximum" />
                  <Num {...P} path={["quantity", k, "step"]} label="Schrittweite" /><Num {...P} path={["quantity", k, "default"]} label="Startwert" />
                </div>
                <label className="f" style={{ marginTop: 10 }}><span>Schnellwahl (Zahlen mit Komma getrennt)</span>
                  <input type="text" value={(cfg.quantity[k].presets ?? []).join(", ")} onChange={(e) => set(["quantity", k, "presets"], e.target.value.split(",").map((x) => Number(x.trim())).filter((n) => Number.isFinite(n) && n > 0))} />
                </label>
              </div>
            ))}
            <div className="grid"><Txt {...P} path={["quantity", "shortInfo"]} label="Hilfetext Kurz" /><Txt {...P} path={["quantity", "longInfo"]} label="Hilfetext Lang" /></div>
          </div>
        </>
      )}

      {sec === "effort" && (
        <>
          <LevelsEditor {...P} path={["shortEffort"]} title="Aufwandsstufen Kurzvideos" unit="Euro pro Video" />
          <LevelsEditor {...P} path={["longEffort"]} title="Aufwandsstufen Langvideos" unit="Euro pro 5 Minuten fertiger Länge" />
        </>
      )}

      {sec === "addons" && (
        <>
          {(["subtitles", "animation"] as const).map((k) => (
            <div key={k}>
              <div className="panel">
                <h2>{a[k].label}</h2>
                <Chk {...P} path={["addons", k, "enabled"]} label="Sichtbar" />
                <div className="grid"><Txt {...P} path={["addons", k, "label"]} label="Name" /><Txt {...P} path={["addons", k, "info"]} label="Erklärung" area /></div>
              </div>
              <LevelsEditor {...P} path={["addons", k, "levels"]} title={`${a[k].label}: Stufen`} unit="Euro pro Video" />
            </div>
          ))}
          <div className="panel">
            <h2>Thumbnails und Vorschaubild</h2>
            <p>Langvideos: bis zu „Höchstens pro Langvideo“ Thumbnails pro Video. Kurzvideos: genau ein Vorschaubild, mit demselben Einkauf pro Stück. Der Name und die Erklärung gelten für Langvideos. Das Wort „Vorschaubild“ für Kurzvideos änderst du unter Beschriftungen.</p>
            <Chk {...P} path={["addons", "thumbnails", "enabled"]} label="Sichtbar" />
            <div className="grid">
              <Txt {...P} path={["addons", "thumbnails", "label"]} label="Name" /><Txt {...P} path={["addons", "thumbnails", "info"]} label="Erklärung" area />
              <Num {...P} path={["addons", "thumbnails", "costPerPiece"]} label="Einkauf pro Stück" />
              <Num {...P} path={["addons", "thumbnails", "marginPct"]} label="Eigene Marge in Prozent" optional />
              <Num {...P} path={["addons", "thumbnails", "maxPerVideo"]} label="Höchstens pro Langvideo" />
            </div>
          </div>
          {(["colorGrading", "soundDesign"] as const).map((k) => (
            <div className="panel" key={k}>
              <h2>{a[k].label}</h2>
              <Chk {...P} path={["addons", k, "enabled"]} label="Sichtbar" />
              <div className="grid">
                <Txt {...P} path={["addons", k, "label"]} label="Name" /><Txt {...P} path={["addons", k, "info"]} label="Erklärung" area />
                <Num {...P} path={["addons", k, "cost"]} label="Einkauf pro Video" /><Num {...P} path={["addons", k, "marginPct"]} label="Eigene Marge in Prozent" optional />
              </div>
            </div>
          ))}
          <div className="panel">
            <h2>Veröffentlichungsservice</h2>
            <Chk {...P} path={["publishing", "enabled"]} label="Sichtbar" />
            <div className="grid">
              <Txt {...P} path={["publishing", "label"]} label="Name" /><Txt {...P} path={["publishing", "info"]} label="Erklärung" area />
              <label className="f"><span>Abrechnung</span>
                <select value={cfg.publishing.mode} onChange={(e) => set(["publishing", "mode"], e.target.value)}>
                  <option value="perVideo">pro Video</option><option value="flat">pauschal pro Monat</option>
                </select>
              </label>
              <Num {...P} path={["publishing", "cost"]} label="Einkauf" /><Num {...P} path={["publishing", "marginPct"]} label="Eigene Marge in Prozent" optional />
            </div>
          </div>
          <OptionsEditor {...P} path={["publishing", "platforms"]} title="Plattformen" />
          <div className="panel">
            <h2>Beratung mit KI</h2>
            <Chk {...P} path={["consulting", "enabled"]} label="Sichtbar" />
            <div className="grid">
              <Txt {...P} path={["consulting", "label"]} label="Name" /><Txt {...P} path={["consulting", "info"]} label="Erklärung" area />
              <label className="f"><span>Abrechnung</span>
                <select value={cfg.consulting.mode} onChange={(e) => set(["consulting", "mode"], e.target.value)}>
                  <option value="once">einmalig</option><option value="monthly">monatlich</option>
                </select>
              </label>
              <Num {...P} path={["consulting", "cost"]} label="Einkauf" /><Num {...P} path={["consulting", "marginPct"]} label="Eigene Marge in Prozent" optional />
            </div>
          </div>
        </>
      )}

      {sec === "flow" && (
        <>
          <div className="panel">
            <h2>Onboarding</h2>
            <div className="grid">
              <Txt {...P} path={["onboarding", "standardLabel"]} label="Standard-Name" /><Txt {...P} path={["onboarding", "standardInfo"]} label="Standard-Erklärung" area />
              <Num {...P} path={["onboarding", "setupFee"]} label="Einrichtungspauschale (Verkauf, einmalig)" hint="Startwert 150, üblich 100 bis 200" />
            </div>
            <h3>Erweitertes Onboarding</h3>
            <Chk {...P} path={["onboarding", "extended", "enabled"]} label="Sichtbar" />
            <div className="grid">
              <Txt {...P} path={["onboarding", "extended", "label"]} label="Name" /><Txt {...P} path={["onboarding", "extended", "info"]} label="Erklärung" area />
              <Num {...P} path={["onboarding", "extendedFee"]} label="Preis für den Kunden (Verkauf, einmalig)" hint="Fester Preis, Startwert 100" /><Num {...P} path={["onboarding", "extended", "cost"]} label="Dein Einkauf (nur intern, einmalig)" hint="Nur für die Gewinnanzeige im Simulator" />
            </div>
          </div>
          <div className="panel">
            <h2>Lieferzeit</h2>
            <div className="grid"><Txt {...P} path={["delivery", "standardLabel"]} label="Standard-Name" /><Txt {...P} path={["delivery", "standardInfo"]} label="Standard-Erklärung" area /></div>
            <h3>Express</h3>
            <Chk {...P} path={["delivery", "express", "enabled"]} label="Sichtbar" />
            <div className="grid">
              <Txt {...P} path={["delivery", "express", "label"]} label="Name" /><Txt {...P} path={["delivery", "express", "info"]} label="Erklärung" area />
              <Num {...P} path={["delivery", "express", "cost"]} label="Einkauf pro Video" /><Num {...P} path={["delivery", "express", "marginPct"]} label="Eigene Marge in Prozent" optional />
            </div>
          </div>
        </>
      )}

      {sec === "rules" && (
        <div className="panel">
          <h2>Regeln</h2>
          <div className="item">
            <Chk {...P} path={["settings", "startDiscount", "enabled"]} label="Startrabatt für den ersten Monat" />
            <div className="grid">
              <Num {...P} path={["settings", "startDiscount", "marginReductionPts"]} label="Marge sinkt um Prozentpunkte" />
              <Num {...P} path={["settings", "startDiscount", "minMarginPct"]} label="Marge fällt nie unter (Prozent)" />
            </div>
          </div>
          <div className="item">
            <Chk {...P} path={["settings", "volumeTiers", "enabled"]} label="Mengenstaffel" />
            {cfg.settings.volumeTiers.tiers.map((t, i) => (
              <div className="row" key={i} style={{ marginTop: 8 }}>
                <Num {...P} path={["settings", "volumeTiers", "tiers", i, "fromVideos"]} label="ab Videos pro Monat" />
                <Num {...P} path={["settings", "volumeTiers", "tiers", i, "discountPct"]} label="Rabatt in Prozent" />
                <button className="mini" aria-label="entfernen" onClick={() => set(["settings", "volumeTiers", "tiers"], cfg.settings.volumeTiers.tiers.filter((_, x) => x !== i))}>✕</button>
              </div>
            ))}
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => set(["settings", "volumeTiers", "tiers"], [...cfg.settings.volumeTiers.tiers, { fromVideos: 100, discountPct: 15 }])}>Stufe hinzufügen</button>
          </div>
          <div className="item">
            <label className="f"><span>Runden auf</span>
              <select value={cfg.settings.rounding} onChange={(e) => set(["settings", "rounding"], e.target.value)}>
                <option value="euro">volle Euro</option><option value="half">halbe Euro</option>
              </select>
            </label>
          </div>
          <div className="item">
            <Chk {...P} path={["settings", "minTerm", "enabled"]} label="Mindestlaufzeit anzeigen (nur Text)" />
            <Num {...P} path={["settings", "minTerm", "months"]} label="Monate" />
          </div>
          <div className="item">
            <Chk {...P} path={["settings", "videoCall", "enabled"]} label="Terminlink ab einer Preisgrenze anzeigen" />
            <div className="grid">
              <Num {...P} path={["settings", "videoCall", "thresholdEur"]} label="Ab Euro pro Monat" />
              <Txt {...P} path={["settings", "videoCall", "link"]} label="Link zum Termin" />
            </div>
          </div>
        </div>
      )}

      {sec === "margins" && (
        <div className="panel">
          <h2>Margentabelle</h2>
          <p>Die Marge hängt von den Einkaufskosten ab: von (einschließlich) bis (ausschließlich). Leer bei "bis" heißt nach oben offen. Verkaufspreis = Einkauf geteilt durch (1 minus Marge).</p>
          <table>
            <thead><tr><th>Einkauf von</th><th>bis</th><th>Marge in Prozent</th><th></th></tr></thead>
            <tbody>
              {cfg.marginTable.map((r, i) => (
                <tr key={i}>
                  <td><Num {...P} path={["marginTable", i, "from"]} label="von" /></td>
                  <td><label className="f"><span className="sr-only">bis</span>
                    <input type="number" min={0} step="any" value={r.to === null ? "" : r.to} placeholder="offen" onChange={(e) => set(["marginTable", i, "to"], e.target.value === "" ? null : Number(e.target.value))} /></label></td>
                  <td><Num {...P} path={["marginTable", i, "marginPct"]} label="Marge" /></td>
                  <td><button className="mini" aria-label="Zeile entfernen" disabled={cfg.marginTable.length <= 1} onClick={() => set(["marginTable"], cfg.marginTable.filter((_, x) => x !== i))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => set(["marginTable"], [...cfg.marginTable, { from: 0, to: null, marginPct: 30 }])}>Zeile hinzufügen</button>
        </div>
      )}

      {sec === "texts" && (
        <div className="panel">
          <h2>Texte</h2>
          <div className="grid">
            <Txt {...P} path={["texts", "disclaimer"]} label="Hinweis unter dem Preis" area />
            <Txt {...P} path={["texts", "nothingSelected"]} label="Hinweis ohne Auswahl" area />
            <Txt {...P} path={["texts", "summaryIntro"]} label="Einleitung Zusammenfassung" area />
            <Txt {...P} path={["texts", "consent"]} label="Einwilligungshinweis" area hint='Das Wort "Datenschutzerklärung" wird zum Link' />
            <Txt {...P} path={["texts", "thanksTitle"]} label="Danke-Seite, Titel" />
            <Txt {...P} path={["texts", "thanksText"]} label="Danke-Seite, Text" area />
            <Txt {...P} path={["texts", "customTitle"]} label="Individuelle Anfrage, Titel" />
            <Txt {...P} path={["texts", "customText"]} label="Individuelle Anfrage, Text" area />
          </div>
        </div>
      )}

      {sec === "labels" && (
        <div className="panel">
          <h2>Beschriftungen</h2>
          <p>Alle Wörter der Oberfläche, die nicht schon unter Schritte, Optionen, Zusätze oder Texte stehen. Platzhalter in geschweiften Klammern, zum Beispiel {"{amount}"}, bitte stehen lassen.</p>
          {Array.from(new Set(UI_FIELDS.map((f) => f[1]))).map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              <div className="grid">
                {UI_FIELDS.filter((f) => f[1] === group).map(([key, , desc]) => (
                  <Txt key={key} {...P} path={["ui", key]} label={desc} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {sec === "json" && <JsonEditor cfg={cfg} replace={replace} />}
    </>
  );
}

function JsonEditor({ cfg, replace }: { cfg: Config; replace: (c: Config) => void }) {
  const [text, setText] = useState(() => JSON.stringify(cfg, null, 2));
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="panel">
      <h2>Erweitert: JSON</h2>
      <p>Für Profis. Prüft nur, ob es gültiges JSON ist. Der Server prüft beim Speichern noch einmal.</p>
      <textarea style={{ minHeight: 420, fontFamily: "ui-monospace, monospace", fontSize: 13 }} value={text} onChange={(e) => setText(e.target.value)} />
      {err && <p className="error">{err}</p>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => { try { replace(JSON.parse(text)); setErr(null); } catch (e) { setErr("Das ist kein gültiges JSON."); } }}>In den Entwurf übernehmen</button>
        <button className="btn ghost" onClick={() => setText(JSON.stringify(cfg, null, 2))}>Neu laden</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Simulator */

function Simulator({ cfg, defSel, dirty }: { cfg: Config; defSel: Selection; dirty: boolean }) {
  const [sel, setSel] = useState<Selection>({ ...defSel, kinds: { short: true, long: true }, qtyShort: 20 });
  const [q, setQ] = useState<InternalQuote | null>(null);
  const patch = (p: Partial<Selection>) => setSel((s) => ({ ...s, ...p }));
  const alive = useRef(0);

  useEffect(() => {
    const id = ++alive.current;
    const t = setTimeout(async () => {
      const r = await api("/api/admin/simulate", "POST", { selection: sel });
      if (r.ok && id === alive.current) setQ(r.data as InternalQuote);
    }, 150);
    return () => clearTimeout(t);
  }, [sel]);

  const levelsSel = (levels: Level[], v: string, on: (id: string) => void, label: string) => (
    <label className="f"><span>{label}</span><select value={v} onChange={(e) => on(e.target.value)}>{levels.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
  );
  const chk = (k: keyof Selection, label: string) => (
    <label className="row" style={{ minHeight: 42 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={Boolean(sel[k])} onChange={(e) => patch({ [k]: e.target.checked } as Partial<Selection>)} /><span>{label}</span></label>
  );
  const num = (k: "qtyShort" | "qtyLong" | "longMinutes" | "thumbnails", label: string) => (
    <label className="f"><span>{label}</span><input type="number" min={0} value={sel[k]} onChange={(e) => patch({ [k]: Number(e.target.value) } as Partial<Selection>)} /></label>
  );

  const margin = q && q.monthlySell > 0 ? (q.monthlyProfit / q.monthlySell) * 100 : 0;
  return (
    <>
      <p className="msg">Der Simulator rechnet mit dem gespeicherten Entwurf. {dirty && <b>Du hast ungespeicherte Änderungen. Erst "Entwurf speichern", dann stimmt die Rechnung.</b>}</p>
      <div className="panel">
        <h2>Beispielwarenkorb</h2>
        <div className="grid">
          <label className="row"><input type="checkbox" style={{ width: 22, height: 22 }} checked={sel.kinds.short} onChange={(e) => patch({ kinds: { ...sel.kinds, short: e.target.checked } })} /><span>Kurzvideos</span></label>
          <label className="row"><input type="checkbox" style={{ width: 22, height: 22 }} checked={sel.kinds.long} onChange={(e) => patch({ kinds: { ...sel.kinds, long: e.target.checked } })} /><span>Langvideos</span></label>
          {num("qtyShort", "Kurzvideos pro Monat")}
          {levelsSel(cfg.shortEffort, sel.effortShort, (id) => patch({ effortShort: id }), "Aufwand Kurz")}
          {num("qtyLong", "Langvideos pro Monat")}
          {num("longMinutes", "Minuten pro Langvideo")}
          {levelsSel(cfg.longEffort, sel.effortLong, (id) => patch({ effortLong: id }), "Aufwand Lang")}
          {levelsSel(cfg.addons.subtitles.levels, sel.subtitles, (id) => patch({ subtitles: id }), "Untertitel")}
          {levelsSel(cfg.addons.animation.levels, sel.animation, (id) => patch({ animation: id }), "Animation")}
          {num("thumbnails", "Thumbnails pro Langvideo")}
        </div>
        <div className="grid">
          {chk("thumbShort", "Vorschaubild Kurzvideos")}{chk("colorGrading", "Color Grading")}{chk("soundDesign", "Sounddesign")}{chk("publishing", "Veröffentlichung")}
          {chk("consulting", "Beratung")}{chk("onboardingExtended", "Erweitertes Onboarding")}{chk("express", "Express")}
        </div>
      </div>
      {q && (
        <div className="panel">
          <h2>Ergebnis</h2>
          <div className="grid" style={{ marginBottom: 16 }}>
            <div><small>Einkauf pro Monat</small><br /><b>{eur(q.monthlyCost)}</b></div>
            <div><small>Verkauf pro Monat</small><br /><b>{eur(q.monthlySell)}</b></div>
            <div><small>Gewinn pro Monat</small><br /><b className="ok">{eur(q.monthlyProfit)}</b></div>
            <div><small>Marge gesamt</small><br /><b>{margin.toFixed(1)} Prozent</b></div>
            <div><small>Erster Monat (Startrabatt)</small><br /><b>{eur(q.monthlySellFirstMonth)}</b></div>
            <div><small>Einmalig, Verkauf</small><br /><b>{eur(q.onceSell)}</b></div>
          </div>
          {q.volumeDiscountPct > 0 && <p className="callout">Mengenrabatt: {q.volumeDiscountPct} Prozent.</p>}
          <div className="scroll">
            <table>
              <thead><tr><th>Posten</th><th>Art</th><th className="money">Einkauf</th><th className="money">Marge</th><th className="money">Verkauf</th><th className="money">Gewinn</th><th className="money">Erster Monat</th></tr></thead>
              <tbody>
                {q.lines.map((l) => (
                  <tr key={l.key}>
                    <td>{l.label}{l.detail ? <small> ({l.detail})</small> : null}</td>
                    <td>{l.once ? "einmalig" : "monatlich"}</td>
                    <td className="money">{eur(l.cost)}</td>
                    <td className="money">{l.marginPct.toFixed(1)} %</td>
                    <td className="money">{eur(l.sell)}</td>
                    <td className="money">{eur(l.sell - l.cost)}</td>
                    <td className="money">{l.once ? "" : eur(l.sellFirstMonth)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------ Anfragen */

function Requests() {
  const [rows, setRows] = useState<Req[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api("/api/admin/requests"); if (r.ok) setRows((r.data as any).requests); }, []);
  useEffect(() => { load(); }, [load]);
  const note = async (id: string, text: string) => { await api("/api/admin/requests", "PATCH", { id, note: text }); };
  const status = async (id: string, s: string) => { await api("/api/admin/requests", "PATCH", { id, status: s }); load(); };
  if (!rows) return <p>Lade …</p>;
  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Anfragen ({rows.length})</h2>
        <a className="btn ghost" href="/api/admin/requests/export">Als CSV exportieren</a>
      </div>
      {rows.length === 0 && <p>Noch keine Anfragen.</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>Eingang</th><th>Art</th><th>Kontakt</th><th className="money">Richtwert pro Monat (bei Nach Bedarf: Beispielmonat)</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.id}>
                <tr>
                  <td>{new Date(r.createdAt).toLocaleString("de-DE")}</td>
                  <td><span className="pill">{r.trial ? "Probevideo" : r.kind}</span>{r.v2?.billing && <><br /><span className="pill" style={r.v2.billing === "bedarf" ? { background: "var(--accent)", color: "var(--accent-ink)" } : undefined}>{r.v2.billing === "bedarf" ? "Nach Bedarf" : "Monatsmenge"}</span></>}</td>
                  <td><b>{r.contact.name}</b>{r.contact.company ? `, ${r.contact.company}` : ""}<br /><a href={`mailto:${r.contact.email}`}>{r.contact.email}</a>{r.contact.phone ? <><br />{r.contact.phone}</> : null}</td>
                  <td className="money">{r.quote ? eur(r.quote.monthlySell) : ""}{r.v2?.billing === "bedarf" && r.v2.perVideo != null ? <><br /><small>{eur(r.v2.perVideo)} pro Video, Schätzung {r.v2.estimate} Videos, Aufschlag {r.v2.markupPct} %</small></> : null}</td>
                  <td><select value={r.status} aria-label="Status" onChange={(e) => status(r.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td><button className="mini" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>{open === r.id ? "Zu" : "Mehr"}</button></td>
                </tr>
                {open === r.id && (
                  <tr><td colSpan={6}>
                    <label className="f"><span>Notiz (nur intern)</span><textarea defaultValue={r.note ?? ""} onBlur={(e) => note(r.id, e.target.value)} /></label>
                    {r.contact.message && <p><b>Nachricht:</b> {r.contact.message}</p>}
                    {r.quote && <p>Einkauf pro Monat {eur(r.quote.monthlyCost)}, Gewinn pro Monat {eur(r.quote.monthlyProfit)}, einmalig {eur(r.quote.onceSell)}.</p>}
                    {r.selection && <pre>{JSON.stringify(r.selection, null, 2)}</pre>}
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Versionen */

function Versions({ onRestored }: { onRestored: () => void }) {
  const [list, setList] = useState<{ version: number; savedAt: string }[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api("/api/admin/versions"); if (r.ok) setList((r.data as any).versions); }, []);
  useEffect(() => { load(); }, [load]);
  const restore = async (v: number) => {
    if (!confirm(`Version ${v} wiederherstellen und sofort veröffentlichen?`)) return;
    const r = await api("/api/admin/versions", "POST", { version: v });
    if (!r.ok) return setErr((r.data as any).error ?? "Fehler");
    onRestored(); load();
  };
  if (!list) return <p>Lade …</p>;
  return (
    <div className="panel">
      <h2>Versionen</h2>
      <p>Jedes Veröffentlichen legt eine Version an. Zurücksetzen veröffentlicht die alte Fassung als neue Version.</p>
      {err && <p className="error">{err}</p>}
      {list.length === 0 && <p>Noch nichts veröffentlicht. Bis dahin gelten die Startwerte aus der Seed-Datei.</p>}
      <table><tbody>
        {list.map((v, i) => (
          <tr key={v.version}><td>Version {v.version}{i === 0 ? " (live)" : ""}</td><td>{new Date(v.savedAt).toLocaleString("de-DE")}</td>
            <td>{i > 0 && <button className="btn ghost" onClick={() => restore(v.version)}>Wiederherstellen</button>}</td></tr>
        ))}
      </tbody></table>
    </div>
  );
}

/* ------------------------------------------------------------ Webseite (Inhalte ohne Preise) */

const SITE_SECTIONS = [
  ["neu", "Startseite (aktuell)"], ["start", "Alte Startseite (/new)"], ["audience", "Zielgruppen"], ["flow", "Ablauf und Leistungen"], ["refs", "Referenzen (YouTube)"], ["instagram", "Instagram"],
  ["voices", "Kundenstimmen"], ["stats", "Kennzahlen"], ["rel", "Zuverlässigkeit"], ["faq", "FAQ"], ["terms", "Lieferzeiten"],
  ["promo", "Aktionen"], ["contact", "Kontakt"], ["legal", "Rechtstexte"], ["seo", "SEO und Design"], ["labels", "Beschriftungen"], ["media", "Medien"],
] as const;

const SECTION_NAMES: Record<string, string> = {
  hero: "Hero", audience: "Für wen", flow: "So läuft es", services: "Leistungen", proof: "Referenzen und Belege", reliability: "Zuverlässigkeit", portal: "Kundenbereich-Hinweis", faq: "FAQ", cta: "Abschluss", trial: "Probevideo", pricing: "Preise und Rahmen", about: "Über mich",
};

/** Alle Texte der aktuellen Startseite. Leer lassen oder zurücksetzen = Standardtext aus dem Code. Referenzen, Über mich, Kundenbereich, Kontakt und Rechtstexte stehen in den anderen Reitern. */
function NeuTexts({ cfg, set }: { cfg: Config; set: SetFn }) {
  const over = ((cfg.site as any).neu ?? {}) as Record<string, string>;
  const fields = flattenTexts();
  const groups = [...new Set(fields.map(([k]) => groupOf(k)))];
  const [open, setOpen] = useState<string>(groups[0]);
  return (
    <>
      <p className="callout">Hier stehen alle Texte der Startseite. Geänderte Felder sind markiert. Mit "Zurücksetzen" gilt wieder der Standardtext. Preise stehen auch in den Texten (zum Beispiel "299 €"), ändere sie bei Bedarf an allen Stellen: Pakete, FAQ und Hero. Danach oben speichern und veröffentlichen.</p>
      {groups.map((g) => {
        const rows = fields.filter(([k]) => groupOf(k) === g);
        const changed = rows.filter(([k, d]) => over[k]?.trim() && over[k] !== d).length;
        return (
          <div key={g} className="panel">
            <button type="button" className="row" style={{ justifyContent: "space-between", width: "100%", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }} onClick={() => setOpen(open === g ? "" : g)} aria-expanded={open === g}>
              <h2 style={{ margin: 0 }}>{g}{changed ? ` (${changed} geändert)` : ""}</h2><span>{open === g ? "−" : "+"}</span>
            </button>
            {open === g && rows.map(([k, d]) => {
              const v = over[k]?.trim() ? over[k] : d;
              const edited = v !== d;
              const long = d.length > 70;
              return (
                <label key={k} className="f"><span>{fieldName(k)}{edited ? " (geändert)" : ""}</span>
                  {long ? <textarea value={v} onChange={(e) => set(["site", "neu", k], e.target.value)} /> : <input type="text" value={v} onChange={(e) => set(["site", "neu", k], e.target.value)} />}
                  {edited && <small>Standard: {d} <button type="button" className="btn small ghost" style={{ marginLeft: 8 }} onClick={() => set(["site", "neu", k], "")}>Zurücksetzen</button></small>}
                </label>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

/** Eine Zeile pro Eintrag. */
function Lines({ cfg, set, path, label, hint }: { cfg: Config; set: SetFn; path: Path; label: string; hint?: string }) {
  const arr = (getAt(cfg, path) ?? []) as string[];
  return (
    <label className="f"><span>{label}</span>
      <textarea value={arr.join("\n")} onChange={(e) => set(path, e.target.value.split("\n"))} onBlur={() => set(path, arr.map((x) => x.trim()).filter(Boolean))} />
      <small>{hint ?? "Eine Zeile pro Eintrag."}</small>
    </label>
  );
}

function Tags({ cfg, set, path, label }: { cfg: Config; set: SetFn; path: Path; label: string }) {
  const arr = (getAt(cfg, path) ?? []) as string[];
  return (
    <label className="f"><span>{label}</span>
      <input type="text" defaultValue={arr.join(", ")} onBlur={(e) => set(path, e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
      <small>Mit Komma trennen.</small>
    </label>
  );
}

function Img({ cfg, set, path, label }: { cfg: Config; set: SetFn; path: Path; label: string }) {
  const [err, setErr] = useState<string | null>(null);
  const up = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    const fd = new FormData(); fd.append("file", f);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const d = await res.json().catch(() => ({}));
    if (res.ok) set(path, d.url); else setErr(d.error ?? "Upload nicht möglich.");
  };
  const v = (getAt(cfg, path) ?? "") as string;
  return (
    <div className="f">
      <Txt cfg={cfg} set={set} path={path} label={label} hint="Link einfügen (Medien) oder Bild hochladen." />
      <input type="file" accept="image/*" aria-label={`${label} hochladen`} onChange={(e) => up(e.target.files?.[0])} />
      {v && /* eslint-disable-next-line @next/next/no-img-element */ <img src={v} alt="" style={{ maxHeight: 70, borderRadius: 8 }} />}
      {err && <small className="error">{err}</small>}
    </div>
  );
}

/** Feld für Video 2 und 3: schreibt in references[idx].videos[n], ohne die Reihenfolge zu verlieren. */
function VideoLink({ cfg, set, idx, n, label }: { cfg: Config; set: SetFn; idx: number; n: number; label: string }) {
  const arr = ((getAt(cfg, ["site", "references", idx, "videos"]) ?? []) as string[]).slice(0, 2);
  return (
    <label className="f"><span>{label}</span>
      <input type="text" value={arr[n] ?? ""} onChange={(e) => { const next = [arr[0] ?? "", arr[1] ?? ""]; next[n] = e.target.value; set(["site", "references", idx, "videos"], next); }} />
    </label>
  );
}

const rid = () => Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().slice(0, 10);

function ListShell<T extends { id: string }>({ cfg, set, path, title, add, render, hint }: { cfg: Config; set: SetFn; path: Path; title: string; add: () => T; render: (it: T, i: number) => React.ReactNode; hint?: string }) {
  const arr = getAt(cfg, path) as T[];
  return (
    <div className="panel">
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      {arr.map((it, i) => (
        <div key={it.id} className="item">
          <div className="row" style={{ justifyContent: "flex-end" }}><Order i={i} len={arr.length} onMove={(d) => set(path, move(arr, i, d))} onRemove={() => confirm("Eintrag löschen?") && set(path, arr.filter((_, x) => x !== i))} /></div>
          {render(it, i)}
        </div>
      ))}
      <button className="btn ghost" onClick={() => set(path, [...arr, add()])}>Hinzufügen</button>
    </div>
  );
}

/** Instagram Kanäle: beliebig viele, einzeln oder als Liste von Handles hinzufügen, klar beschriftet entfernen. */
function InstagramEditor({ cfg, set }: { cfg: Config; set: SetFn }) {
  const path: Path = ["site", "instagram"];
  const arr = (getAt(cfg, path) ?? []) as InstaChannel[];
  const [bulk, setBulk] = useState("");
  const handleOf = (line: string) => {
    const m = line.trim().match(/instagram\.com\/([A-Za-z0-9._]+)/i);
    return (m ? m[1] : line.trim().replace(/^@/, "")).replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
  };
  const addOne = () => set(path, [...arr, { id: rid(), name: "Neuer Kanal", handle: "", url: "", image: "", note: "", published: false }]);
  const addBulk = () => {
    const handles = [...new Set(bulk.split("\n").map(handleOf).filter(Boolean))];
    if (!handles.length) return;
    set(path, [...arr, ...handles.map((h) => ({ id: rid(), name: h, handle: h, url: "", image: "", note: "", published: true }))]);
    setBulk("");
  };
  const published = arr.filter((c) => c.published).length;
  return (
    <div className="panel">
      <h2>Instagram-Kanäle ({arr.length})</h2>
      <p>Jeder Kanal erscheint als quadratisches Posting im Instagram-Raster (zweiter Reiter unter Referenzen), ein Klick führt zum Profil. Es genügt der Handle. Ohne Haken bleibt ein Kanal unsichtbar. Sind keine Kanäle veröffentlicht, verschwindet der Instagram-Schalter auf der Seite. Aktuell sichtbar: {published}.</p>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <button className="btn" onClick={addOne}>+ Kanal hinzufügen</button>
      </div>
      <details style={{ margin: "12px 0" }}>
        <summary>Mehrere Kanäle auf einmal hinzufügen</summary>
        <label className="f" style={{ marginTop: 10 }}><span>Handles oder Profil-Links, ein Eintrag pro Zeile</span>
          <textarea value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"onmedia\n@zweiter.kanal\nhttps://www.instagram.com/dritter_kanal/"} />
          <small>Die Kanäle werden sofort veröffentlicht. Bilder trägst du danach pro Kanal ein.</small>
        </label>
        <button className="btn ghost" onClick={addBulk} disabled={!bulk.trim()}>Hinzufügen</button>
      </details>
      {arr.length === 0 && <p className="callout">Noch kein Kanal. Lege oben den ersten an.</p>}
      {arr.map((c, i) => (
        <details key={c.id} className={`item ${c.published ? "" : "off"}`} open={arr.length <= 6}>
          <summary style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", minHeight: 44 }}>
            {c.image /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={c.image} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 8 }} /> : <span style={{ width: 40, height: 40, borderRadius: 8, background: "var(--surface-2)", flex: "none" }} />}
            <b>{c.name || "Ohne Namen"}</b>
            <small style={{ color: "var(--mute)" }}>{c.handle ? `@${c.handle.replace(/^@/, "")}` : "kein Handle"} · {c.published ? "sichtbar" : "unsichtbar"}</small>
          </summary>
          <div style={{ marginTop: 12 }}>
            <Chk cfg={cfg} set={set} path={["site", "instagram", i, "published"]} label="Veröffentlicht" />
            <div className="grid">
              <Txt cfg={cfg} set={set} path={["site", "instagram", i, "name"]} label="Name des Kanals" />
              <Txt cfg={cfg} set={set} path={["site", "instagram", i, "handle"]} label="Instagram-Handle (ohne @)" />
              <Txt cfg={cfg} set={set} path={["site", "instagram", i, "url"]} label="Profil-Link (optional)" hint="Nur nötig, wenn der Link nicht aus dem Handle entstehen soll. Muss mit https:// beginnen." />
              <Txt cfg={cfg} set={set} path={["site", "instagram", i, "note"]} label="Kurzinfo (optional, nur ohne Handle sichtbar)" />
              <Img cfg={cfg} set={set} path={["site", "instagram", i, "image"]} label="Bild (quadratisch, z. B. Profilbild oder bestes Posting)" />
            </div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 12, flexWrap: "wrap", gap: 10 }}>
              <div className="tools-r">
                <button className="mini" aria-label="nach oben" disabled={i === 0} onClick={() => set(path, move(arr, i, -1))}>↑ nach oben</button>
                <button className="mini" aria-label="nach unten" disabled={i === arr.length - 1} onClick={() => set(path, move(arr, i, 1))}>↓ nach unten</button>
              </div>
              <button className="btn ghost small" onClick={() => confirm(`Kanal "${c.name || "ohne Namen"}" entfernen?`) && set(path, arr.filter((_, x) => x !== i))}>Kanal entfernen</button>
            </div>
          </div>
        </details>
      ))}
      {arr.length > 3 && <button className="btn" onClick={addOne}>+ Kanal hinzufügen</button>}
    </div>
  );
}

function SiteEditor({ cfg, set }: { cfg: Config; set: SetFn }) {
  const [sec, setSec] = useState<(typeof SITE_SECTIONS)[number][0]>("neu");
  const P = { cfg, set };
  const s = cfg.site;
  const T = (path: Path, label: string, area?: boolean, hint?: string) => <Txt {...P} path={["site", ...path]} label={label} area={area} hint={hint} />;
  return (
    <>
      <p className="callout">Platzhalter wie <code>{"{expressHours}"}</code> werden aus dem Reiter Lieferzeiten gefüllt. So steht jede Zahl nur einmal da.</p>
      <div className="tabs">{SITE_SECTIONS.map(([id, label]) => <button key={id} className="tab" aria-selected={sec === id} onClick={() => setSec(id)}>{label}</button>)}</div>

      {sec === "neu" && <NeuTexts cfg={cfg} set={set} />}

      {sec === "start" && (
        <>
          <div className="panel">
            <h2>Abschnitte der Startseite</h2>
            <p>Reihenfolge und Sichtbarkeit.</p>
            {s.sections.map((x, i) => (
              <div key={x.id} className={`item ${x.enabled ? "" : "off"}`}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <Chk {...P} path={["site", "sections", i, "enabled"]} label={SECTION_NAMES[x.id] ?? x.id} />
                  <Order i={i} len={s.sections.length} onMove={(d) => set(["site", "sections"], move(s.sections, i, d))} />
                </div>
              </div>
            ))}
          </div>
          <div className="panel"><h2>Hero</h2><div className="grid">
            {T(["hero", "title"], "Überschrift (Kernbotschaft)", true)}{T(["hero", "sub"], "Unterzeile", true)}
            {T(["hero", "primary"], "Hauptbutton")}{T(["hero", "custom"], "Nebenbutton (ohne Probevideo)")}{T(["hero", "trialCta"], "Nebenbutton (mit Probevideo)")}
            {T(["hero", "miniLabel"], "Mini-Regler: Frage")}{T(["hero", "miniNote"], "Mini-Regler: Hinweis")}{T(["hero", "miniButton"], "Mini-Regler: Button")}
          </div></div>
          <div className="panel"><h2>Hinweis auf den Kundenbereich</h2><div className="grid">{T(["portal", "title"], "Titel")}{T(["portal", "button"], "Button")}</div>{T(["portal", "lead"], "Einleitung", true)}<Lines {...P} path={["site", "portal", "steps"]} label="Drei Schritte (Liste)" /></div>
          <div className="panel"><h2>Probevideo (so funktioniert es)</h2><div className="grid">{T(["trial", "title"], "Titel")}{T(["trial", "button"], "Button")}</div>{T(["trial", "lead"], "Einleitung", true)}<Lines {...P} path={["site", "trial", "steps"]} label="Drei Schritte (Liste)" /></div>
          <div className="panel"><h2>Preise und Rahmen</h2><div className="grid">{T(["pricing", "title"], "Titel")}</div>{T(["pricing", "lead"], "Einleitung", true)}<Lines {...P} path={["site", "pricing", "facts"]} label="Eckdaten (Liste, {minMonthly} und {minTermMonths} sind erlaubt)" />
            {s.pricing.tiers.map((x, i) => <div key={i} className="item"><div className="grid">{T(["pricing", "tiers", i, "title"], `Einstieg ${i + 1}: Titel`)}{T(["pricing", "tiers", i, "button"], "Button")}</div>{T(["pricing", "tiers", i, "text"], "Text", true)}</div>)}
            {T(["pricing", "note"], "Hinweis unter den Einstiegen", true)}</div>
          <div className="panel"><h2>Über mich</h2><p>Sichtbar schaltest du oben bei den Abschnitten der Startseite.</p>
            <div className="grid">{T(["about", "title"], "Titel")}{T(["about", "name"], "Name")}{T(["about", "role"], "Funktion")}{T(["about", "historyTitle"], "Titel der aufklappbaren Historie")}</div>
            <Img {...P} path={["site", "about", "logo"]} label="Logo (leer = ON Media Logo)" />
            {s.about.blocks.map((x, i) => <div key={i} className="item">{T(["about", "blocks", i, "title"], `Textblock ${i + 1}: Überschrift`)}{T(["about", "blocks", i, "text"], "Text", true)}</div>)}
            {s.about.history.map((x, i) => <div key={i} className="item"><div className="grid">{T(["about", "history", i, "years"], `Historie ${i + 1}: Jahre`)}{T(["about", "history", i, "text"], "Text")}</div></div>)}</div>
          <div className="panel"><h2>Abschluss</h2><div className="grid">{T(["cta", "title"], "Titel")}{T(["cta", "text"], "Text", true)}{T(["cta", "primary"], "Hauptbutton")}{T(["cta", "secondary"], "Nebenbutton")}</div></div>
        </>
      )}

      {sec === "audience" && (
        <div className="panel"><h2>Zielgruppen-Einstiege</h2>{T(["audience", "title"], "Abschnittstitel")}
          {s.audience.items.map((a, i) => (
            <div key={a.id} className="item">
              <div className="grid">{T(["audience", "items", i, "tab"], "Reiter")}{T(["audience", "items", i, "headline"], "Kernbotschaft")}{T(["audience", "items", i, "button"], "Button")}</div>
              <div style={{ marginTop: 10 }}>{T(["audience", "items", i, "text"], "Text", true)}</div>
              <Lines {...P} path={["site", "audience", "items", i, "examples"]} label="Beispielbedarf" />
            </div>
          ))}
        </div>
      )}

      {sec === "flow" && (
        <>
          <div className="panel"><h2>So läuft es</h2><div className="grid">{T(["flow", "title"], "Titel")}{T(["flow", "intro"], "Einleitung", true)}</div>
            {s.flow.steps.map((st, i) => (
              <div key={i} className="item"><div className="grid">{T(["flow", "steps", i, "badge"], "Marke")}{T(["flow", "steps", i, "title"], "Titel")}{T(["flow", "steps", i, "text"], "Text", true)}</div></div>
            ))}
          </div>
          <ListShell {...P} path={["site", "services", "items"]} title="Leistungen" add={() => ({ id: rid(), title: "Neu", text: "" })}
            render={(_, i) => <div className="grid">{T(["services", "items", i, "title"], "Titel")}{T(["services", "items", i, "text"], "Ein Satz", true)}</div>} />
          <div className="panel"><div className="grid">{T(["services", "title"], "Titel der Leistungen")}{T(["services", "intro"], "Einleitung", true)}</div></div>
        </>
      )}

      {sec === "refs" && (
        <>
          <div className="panel"><div className="grid">{T(["proof", "title"], "Abschnittstitel")}{T(["proof", "intro"], "Einleitung", true)}</div></div>
          <ListShell {...P} path={["site", "references"]} title="Referenzen" hint="Nur Einträge mit gesetztem Haken sind öffentlich. Besucher sehen zuerst das große Vorschaubild und klicken sich durch die Kunden. Die Videos (1 bis 3, auch YouTube Shorts) öffnen sich erst nach „Videos ansehen“ und laden erst nach einem weiteren Klick."
            add={() => ({ id: rid(), title: "Neue Referenz", client: "", anonymous: false, industry: "", videoUrl: "", thumb: "", beforeUrl: "", afterUrl: "", videos: [], images: [], task: "", result: "", tags: [], since: "", link: "", published: false })}
            render={(r, i) => (
              <>
                <div className="row"><Chk {...P} path={["site", "references", i, "published"]} label="Veröffentlicht" /><Chk {...P} path={["site", "references", i, "anonymous"]} label="Kunde anonymisieren" /></div>
                <div className="grid">
                  {T(["references", i, "title"], "Titel")}{T(["references", i, "client"], "Kunde")}{T(["references", i, "industry"], "Branche")}{T(["references", i, "since"], "Seit (Jahr)")}
                  {T(["references", i, "link"], "Link zum Kunden (Kanal oder Seite)")}
                  <Tags {...P} path={["site", "references", i, "tags"]} label="Tags" />
                </div>
                <div className="grid" style={{ marginTop: 10 }}>
                  <Img {...P} path={["site", "references", i, "thumb"]} label="Großes Vorschaubild (wird zuerst gezeigt)" />
                </div>
                <h3 style={{ marginTop: 14 }}>Videos (1 bis 3, YouTube oder Vimeo)</h3>
                <div className="grid">
                  {T(["references", i, "videoUrl"], "Video 1 (Link)")}
                  <VideoLink {...P} idx={i} n={0} label="Video 2 (Link)" />
                  <VideoLink {...P} idx={i} n={1} label="Video 3 (Link)" />
                </div>
                <details style={{ marginTop: 10 }}><summary>Vorher-Nachher-Bilder (optional)</summary>
                  <div className="grid" style={{ marginTop: 10 }}>
                    <Img {...P} path={["site", "references", i, "beforeUrl"]} label="Vorher-Bild" /><Img {...P} path={["site", "references", i, "afterUrl"]} label="Nachher-Bild" />
                  </div>
                </details>
                <div className="grid" style={{ marginTop: 10 }}>{T(["references", i, "task"], "Aufgabe", true)}{T(["references", i, "result"], "Ergebnis", true)}</div>
              </>
            )} />
        </>
      )}

      {sec === "instagram" && <InstagramEditor cfg={cfg} set={set} />}

      {sec === "voices" && (
        <ListShell {...P} path={["site", "testimonials"]} title="Kundenstimmen" hint="Erscheint nur, wenn Veröffentlicht gesetzt ist UND Freigabe (wer, wann) eingetragen ist. Ohne Stimmen bleibt der Bereich leer und unsichtbar."
          add={() => ({ id: rid(), quote: "", name: "", role: "", company: "", photo: "", approvedBy: "", approvedOn: today(), published: false })}
          render={(t, i) => (
            <>
              <Chk {...P} path={["site", "testimonials", i, "published"]} label="Veröffentlicht" />
              <div className="grid">{T(["testimonials", i, "name"], "Name")}{T(["testimonials", i, "role"], "Rolle")}{T(["testimonials", i, "company"], "Firma")}
                {T(["testimonials", i, "approvedBy"], "Freigabe durch (Name)")}{T(["testimonials", i, "approvedOn"], "Freigabe am (JJJJ-MM-TT)")}<Img {...P} path={["site", "testimonials", i, "photo"]} label="Foto oder Logo" /></div>
              <div style={{ marginTop: 10 }}>{T(["testimonials", i, "quote"], "Zitat", true)}</div>
            </>
          )} />
      )}

      {sec === "stats" && (
        <ListShell {...P} path={["site", "stats"]} title="Kennzahlen" hint="Nur echte Werte, von dir gepflegt, mit Stand-Datum. Zum Beispiel: gelieferte Videos, pünktliche Lieferungen in Prozent. Nichts wird automatisch berechnet."
          add={() => ({ id: rid(), label: "", value: "", asOf: today(), enabled: false })}
          render={(x, i) => (
            <>
              <Chk {...P} path={["site", "stats", i, "enabled"]} label="Anzeigen" />
              <div className="grid">{T(["stats", i, "label"], "Bezeichnung")}{T(["stats", i, "value"], "Wert (z. B. 98 %)")}{T(["stats", i, "asOf"], "Stand")}</div>
            </>
          )} />
      )}

      {sec === "rel" && (
        <div className="panel"><h2>Zuverlässigkeit</h2><div className="grid">{T(["reliability", "title"], "Titel")}{T(["reliability", "promise"], "Versprechen", true)}{T(["reliability", "extraTitle"], "Extra-Titel")}{T(["reliability", "note"], "Hinweis unten", true)}</div>
          {T(["reliability", "correction"], "Korrekturen erklärt", true)}
          <Lines {...P} path={["site", "reliability", "extra"]} label="Was extra kostet (Liste)" />
        </div>
      )}

      {sec === "faq" && (
        <>
          <div className="panel">{T(["faq", "title"], "Titel")}</div>
          <ListShell {...P} path={["site", "faq", "items"]} title="Fragen" add={() => ({ id: rid(), q: "Neue Frage", a: "", enabled: true })}
            render={(f, i) => <><Chk {...P} path={["site", "faq", "items", i, "enabled"]} label="Sichtbar" />{T(["faq", "items", i, "q"], "Frage")}{T(["faq", "items", i, "a"], "Antwort", true)}</>} />
        </>
      )}

      {sec === "terms" && (
        <div className="panel"><h2>Lieferzeiten und Bedingungen</h2>
          <p>Gelten automatisch auf der ganzen Webseite und im Konfigurator. Die Mindestlaufzeit pflegst du unter Konfigurator, Regeln.</p>
          <div className="grid">
            <Num {...P} path={["site", "terms", "starterFirstDraftHours"]} label="Starter: erster Entwurf (Stunden)" />
            <Num {...P} path={["site", "terms", "starterTotalDays"]} label="Starter: fertig inkl. Korrektur (Werktage)" />
            <Num {...P} path={["site", "terms", "standardHours"]} label="Größeres Paket (Stunden)" />
            <Num {...P} path={["site", "terms", "expressHours"]} label="Express (Stunden)" />
            <Num {...P} path={["site", "terms", "longDaysPer10Min"]} label="Langvideo je 10 Minuten (Werktage)" />
            <Num {...P} path={["site", "terms", "correctionRounds"]} label="Korrekturschleifen inklusive" />
          </div>
        </div>
      )}

      {sec === "promo" && (
        <>
          <div className="panel"><h2>Banner-Hinweis</h2><Chk {...P} path={["site", "promos", "banner", "enabled"]} label="Banner einschalten" />
            <div className="grid">{T(["promos", "banner", "text"], "Text")}{T(["promos", "banner", "linkLabel"], "Linktext")}{T(["promos", "banner", "linkUrl"], "Link")}{T(["promos", "banner", "start"], "Start (JJJJ-MM-TT)")}{T(["promos", "banner", "end"], "Ende (JJJJ-MM-TT)")}</div></div>
          <div className="panel"><h2>Probevideo</h2><Chk {...P} path={["site", "promos", "trial", "enabled"]} label="Probevideo anbieten" />
            <div className="grid">{T(["promos", "trial", "label"], "Titel")}{T(["promos", "trial", "text"], "Text", true)}{T(["promos", "trial", "terms"], "Bedingung", true)}</div></div>
          <p className="callout">Startrabatt: unter Konfigurator, Regeln.</p>
        </>
      )}

      {sec === "contact" && (
        <div className="panel"><h2>Kontakt</h2><div className="grid">{T(["contact", "email"], "E-Mail")}{T(["contact", "phone"], "Telefon")}{T(["contact", "whatsapp"], "WhatsApp-Link")}{T(["contact", "bookingUrl"], "Buchungslink (cal.com)")}</div>
          <h3>Social-Links</h3>
          {s.contact.social.map((x, i) => (
            <div key={i} className="row"><div className="grid" style={{ flex: 1 }}>{T(["contact", "social", i, "label"], "Name")}{T(["contact", "social", i, "url"], "Link")}</div><button className="mini" onClick={() => set(["site", "contact", "social"], s.contact.social.filter((_, k) => k !== i))}>✕</button></div>
          ))}
          <button className="btn ghost" onClick={() => set(["site", "contact", "social"], [...s.contact.social, { label: "Instagram", url: "" }])}>Link hinzufügen</button>
        </div>
      )}

      {sec === "legal" && (
        <div className="panel"><h2>Rechtstexte</h2>
          <p className="callout warn">Nicht rechtlich geprüft. Bitte vor dem Livegang prüfen lassen. Schreibweise: Leerzeile = Absatz, <code>## Titel</code> = Überschrift.</p>
          <label className="f"><span>Impressum</span><textarea style={{ minHeight: 260 }} value={s.legal.impressum} onChange={(e) => set(["site", "legal", "impressum"], e.target.value)} /></label>
          <label className="f"><span>AGB</span><textarea style={{ minHeight: 420 }} value={s.legal.agb} onChange={(e) => set(["site", "legal", "agb"], e.target.value)} /></label>
          <label className="f"><span>Datenschutz</span><textarea style={{ minHeight: 420 }} value={s.legal.datenschutz} onChange={(e) => set(["site", "legal", "datenschutz"], e.target.value)} /></label>
        </div>
      )}

      {sec === "seo" && (
        <>
          {(["home", "konfigurator", "individuell"] as const).map((k) => (
            <div key={k} className="panel"><h2>SEO: {k === "home" ? "Startseite" : k === "konfigurator" ? "Konfigurator" : "Individuelle Anfrage"}</h2><div className="grid">{T(["seo", k, "title"], "Titel")}{T(["seo", k, "description"], "Beschreibung", true)}<Img {...P} path={["site", "seo", k, "image"]} label="Vorschaubild" /></div></div>
          ))}
          <div className="panel"><h2>Design</h2>
            <label className="f"><span>Standard-Ansicht</span><select value={s.design.defaultTheme} onChange={(e) => set(["site", "design", "defaultTheme"], e.target.value)}><option value="system">wie das Gerät</option><option value="dark">dunkel</option><option value="light">hell</option></select></label>
            <small>Logo und Akzentfarbe: Logo liegt in public/logo.png, Farben stehen oben in globals.css (Variable --accent).</small>
          </div>
        </>
      )}

      {sec === "labels" && (
        <>
          <p className="callout">Alle kleinen Texte der Seite: Menü, Monitor, Balken, Fußzeile. Die großen Überschriften und Texte stehen in den anderen Reitern. Leer lassen blendet den Text aus.</p>
          {[...new Set(LABEL_DEFS.map((d) => d[1]))].map((g) => (
            <div key={g} className="panel"><h2>{g}</h2><div className="grid">
              {LABEL_DEFS.filter((d) => d[1] === g).map(([k, , name]) => <Fragment key={k}>{T(["labels", k], name, k === "videoConsent", k === "videoConsent" ? "Leer = kein Text. Der Button nennt den Anbieter (YouTube oder Vimeo), die Datenschutzerklärung erklärt die Datenübertragung. Vor dem ersten Laden muss ein Besucher weiter aktiv klicken, das ist rechtlich nötig." : undefined)}</Fragment>)}
            </div></div>
          ))}
        </>
      )}

      {sec === "media" && (
        <ListShell {...P} path={["site", "media"]} title="Medienbibliothek" hint="Bilder hochladen und Link kopieren, um sie in Referenzen oder SEO einzusetzen. Videos: YouTube oder Vimeo-Link bei der Referenz eintragen."
          add={() => ({ id: rid(), name: "Neues Medium", url: "" })}
          render={(m, i) => <div className="grid">{T(["media", i, "name"], "Name")}<Img {...P} path={["site", "media", i, "url"]} label="Bild" /></div>} />
      )}
    </>
  );
}
