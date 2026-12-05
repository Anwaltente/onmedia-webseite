"use client";
import { useEffect, useState } from "react";

type Opt = {
  id: string; group: string; label: string; info: string; minutes: number; perVideo: boolean;
  cost?: number; marginPct?: number; fixed?: number; longCount?: number; exclusive?: string; service?: "consulting" | "onboarding"; legacy?: boolean; enabled?: boolean;
};
type Cfg = { options: Opt[]; groups: { id: string; label: string }[]; minMonthly: number; setupFee: number; onboardingExtendedFee: number; levelThresholds: { simpleMax: number; mediumMax: number }; changed: boolean };

async function call(method: string, body?: unknown) {
  const res = await fetch("/api/admin/konfigurator", { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}
const numOrUndef = (v: string) => (v.trim() === "" ? undefined : Number(v.replace(",", ".")));

/** Admin für den Konfigurator V2: Elemente je Kategorie ändern, ausblenden, hinzufügen. Wirkt sofort nach dem Speichern. */
export default function AdminKonfiguratorV2() {
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  useEffect(() => { call("GET").then((r) => setCfg(r.data as Cfg)); }, []);
  if (!cfg) return <p>Lade …</p>;

  const upd = (id: string, p: Partial<Opt>) => setCfg({ ...cfg, options: cfg.options.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const add = (group: string) => {
    let n = cfg.options.length + 1;
    while (cfg.options.some((o) => o.id === `neu_${n}`)) n++;
    setCfg({ ...cfg, options: [...cfg.options, { id: `neu_${n}`, group, label: "", info: "", minutes: 5, perVideo: true, fixed: 5 }] });
  };
  const save = async (body: unknown) => {
    const r = await call("PUT", body);
    if (r.ok) { setCfg(r.data as Cfg); setMsg({ t: "Gespeichert. Der Konfigurator V2 zeigt es sofort." }); } else setMsg({ t: (r.data as any).error ?? "Speichern nicht möglich.", bad: true });
  };

  return (
    <div>
      <section className="panel">
        <h2>Konfigurator V2: Rahmen</h2>
        <p className="hint">Der alte Konfigurator (Reiter Konfigurator) bleibt unverändert. Preise hier sind netto pro Monat.</p>
        <div className="grid">
          <label className="f"><span>Mindestpreis pro Monat (Euro)</span><input inputMode="decimal" value={cfg.minMonthly} onChange={(e) => setCfg({ ...cfg, minMonthly: Number(e.target.value) || 0 })} /></label>
          <label className="f"><span>Einrichtung einmalig (Euro)</span><input inputMode="decimal" value={cfg.setupFee} onChange={(e) => setCfg({ ...cfg, setupFee: Number(e.target.value) || 0 })} /></label>
          <label className="f"><span>Erweitertes Onboarding einmalig (Euro)</span><input inputMode="decimal" value={cfg.onboardingExtendedFee} onChange={(e) => setCfg({ ...cfg, onboardingExtendedFee: Number(e.target.value) || 0 })} /></label>
          <label className="f"><span>Stufe mittel ab Aufwand (Minuten)</span><input inputMode="numeric" value={cfg.levelThresholds.simpleMax} onChange={(e) => setCfg({ ...cfg, levelThresholds: { ...cfg.levelThresholds, simpleMax: Number(e.target.value) || 0 } })} /></label>
          <label className="f"><span>Stufe aufwendig ab Aufwand (Minuten)</span><input inputMode="numeric" value={cfg.levelThresholds.mediumMax} onChange={(e) => setCfg({ ...cfg, levelThresholds: { ...cfg.levelThresholds, mediumMax: Number(e.target.value) || 0 } })} /></label>
        </div>
        <p className="hint">Die Stufen ergeben sich aus den Minuten aller gewählten Elemente. Der Kunde sieht sie nie. Beim Wert "Stufe mittel ab" gilt: bis zu dieser Minutenzahl ist die Stufe einfach.</p>
      </section>

      {cfg.groups.map((g) => (
        <section className="panel" key={g.id}>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <label className="f" style={{ minWidth: 220 }}><span>Name der Kategorie (eigene Seite im Konfigurator)</span><input value={g.label} onChange={(e) => setCfg({ ...cfg, groups: cfg.groups.map((x) => (x.id === g.id ? { ...x, label: e.target.value } : x)) })} /></label>
            <button className="btn ghost" onClick={() => add(g.id)}>Element hinzufügen</button>
          </div>
          {cfg.options.filter((o) => o.group === g.id).map((o) => (
            <div key={o.id} className="an-link" style={{ opacity: o.enabled === false ? 0.55 : 1 }}>
              <div className="grid">
                <label className="f"><span>Name</span><input value={o.label} onChange={(e) => upd(o.id, { label: e.target.value })} /></label>
                <label className="f"><span>Beschreibung</span><input value={o.info} onChange={(e) => upd(o.id, { info: e.target.value })} /></label>
                {!o.service && <label className="f"><span>Preis je Video, fest (Euro)</span><input inputMode="decimal" value={o.fixed ?? ""} onChange={(e) => upd(o.id, { fixed: numOrUndef(e.target.value) })} placeholder="leer = aus Einkauf und Marge" /></label>}
                {o.service !== "onboarding" && <label className="f"><span>Einkauf (Euro, statt festem Preis)</span><input inputMode="decimal" value={o.cost ?? ""} onChange={(e) => upd(o.id, { cost: numOrUndef(e.target.value) })} /></label>}
                {o.service !== "onboarding" && <label className="f"><span>Marge in Prozent (leer = Tabelle)</span><input inputMode="decimal" value={o.marginPct ?? ""} onChange={(e) => upd(o.id, { marginPct: numOrUndef(e.target.value) })} /></label>}
                <label className="f"><span>Aufwand in Minuten je Kurzvideo</span><input inputMode="numeric" value={o.minutes} onChange={(e) => upd(o.id, { minutes: Number(e.target.value) || 0 })} /></label>
                <label className="f"><span>Auswahl 1 bis n je Langvideo (leer = keine)</span><input inputMode="numeric" value={o.longCount ?? ""} onChange={(e) => upd(o.id, { longCount: numOrUndef(e.target.value) })} /></label>
              </div>
              <div className="row" style={{ marginTop: 8, flexWrap: "wrap" }}>
                <label className="chk"><input type="checkbox" checked={o.enabled !== false} onChange={(e) => upd(o.id, { enabled: e.target.checked })} /> im Konfigurator zeigen</label>
                <button className="btn ghost small" onClick={() => confirm(`"${o.label || o.id}" entfernen?`) && setCfg({ ...cfg, options: cfg.options.filter((x) => x.id !== o.id) })}>Entfernen</button>
                <small>Kennung {o.id}</small>
              </div>
            </div>
          ))}
        </section>
      ))}

      <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
        <button className="btn" onClick={() => save(cfg)}>Speichern</button>
        <button className="btn ghost" onClick={() => confirm("Alle Änderungen verwerfen und auf den Standard zurück?") && save({ reset: true })}>Auf Standard zurücksetzen</button>
        {cfg.changed && <small>Es gelten geänderte Werte.</small>}
      </div>
      {msg && <p className={`msg ${msg.bad ? "error" : "ok"}`} role="status">{msg.t}</p>}
    </div>
  );
}
