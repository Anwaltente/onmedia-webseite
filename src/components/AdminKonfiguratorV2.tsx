"use client";
import { useEffect, useState } from "react";

type Cfg = { prices: Record<string, number>; defaults: Record<string, number>; labels: Record<string, string>; changed: boolean };

async function call(method: string, body?: unknown) {
  const res = await fetch("/api/admin/konfigurator", { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

const GROUPS: { title: string; keys: string[]; help?: string }[] = [
  { title: "Grundpreise", keys: ["shortBase", "longBase", "longPerMinute", "multiShort", "multiLongPerMinute", "longFactor"] },
  { title: "Schnitt und Text", keys: ["effectDynamic", "effectStory", "subStd", "subAnim", "overlaySimpleShort", "overlaySimpleLongPerMinute", "overlayAnimShort", "overlayAnimLongPerMinute"] },
  { title: "Ton und Bild", keys: ["tone", "music", "sfx", "color", "thumb"] },
  { title: "Lieferung und Service", keys: ["publish", "clips", "expressPct", "consulting", "onboardingExtended"] },
  { title: "Onboarding (Pflicht, einmalig, nach Monatspreis)", keys: ["onboardingLow", "onboardingMid", "onboardingHigh", "onboardingLowBelow", "onboardingMidUpTo"] },
  { title: "Rahmen", keys: ["minMonthly", "firstMonthPct"] },
  { title: "Abrechnung Nach Bedarf", keys: ["bedarfMarkupPct", "bedarfMinBilling", "bedarfMaxPerDelivery"], help: "Aufschlag: Der Preis pro Video steigt um diesen Prozentsatz gegenüber der Monatsmenge, dafür gibt es kein festes Kontingent (Standard 20). Mindestabrechnung: gilt nur in Monaten, in denen mindestens ein Video abgegeben wurde, sonst fällt nichts an (Standard 100). Obergrenze: Bis zu dieser Zahl Videos pro Abgabe gilt die 48 Stunden Zusage, darüber verlängert sich die Lieferzeit oder die Menge wird zwei Werktage vorher gemeldet (Standard 15). Der Hinweistext dazu steht unter Webseite, Texte (Konfigurator: Nach Bedarf)." },
];

/** Admin für den Konfigurator V3: alle Preise sind feste Verkaufspreise. Wirkt sofort nach dem Speichern. */
export default function AdminKonfiguratorV2() {
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  useEffect(() => { call("GET").then((r) => setCfg(r.data as Cfg)); }, []);
  if (!cfg) return <p>Lade …</p>;
  const save = async (body: unknown) => {
    const r = await call("PUT", body);
    if (r.ok) { setCfg(r.data as Cfg); setMsg({ t: "Gespeichert. Der Konfigurator zeigt es sofort." }); } else setMsg({ t: (r.data as any).error ?? "Speichern nicht möglich.", bad: true });
  };
  return (
    <div>
      <p className="hint">Alle Preise sind feste Verkaufspreise in Euro, netto. Es gibt keine Einkaufspreise, Margen, Stufen oder Aufwandsminuten mehr. Der Mengenrabatt (ab 30, 60 und 100 Videos) steht in der Konfigurationsdatei. Der alte Konfigurator (Reiter Konfigurator) bleibt unverändert.</p>
      {GROUPS.map((g) => (
        <section className="panel" key={g.title}>
          <h2>{g.title}</h2>
          {g.help && <p className="hint">{g.help}</p>}
          <div className="grid">
            {g.keys.map((k) => (
              <label className="f" key={k}><span>{cfg.labels[k]}</span>
                <input inputMode="decimal" value={cfg.prices[k]} onChange={(e) => setCfg({ ...cfg, prices: { ...cfg.prices, [k]: e.target.value as unknown as number } })} />
                {cfg.prices[k] !== cfg.defaults[k] && <small>Standard: {cfg.defaults[k]}</small>}
              </label>
            ))}
          </div>
        </section>
      ))}
      <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
        <button className="btn" onClick={() => save({ prices: Object.fromEntries(Object.entries(cfg.prices).map(([k, v]) => [k, String(v).replace(",", ".")])) })}>Speichern</button>
        <button className="btn ghost" onClick={() => confirm("Alle Preise auf den Standard zurücksetzen?") && save({ reset: true })}>Auf Standard zurücksetzen</button>
        {cfg.changed && <small>Es gelten geänderte Preise.</small>}
      </div>
      {msg && <p className={`msg ${msg.bad ? "error" : "ok"}`} role="status">{msg.t}</p>}
    </div>
  );
}
