"use client";
import { useCallback, useEffect, useState } from "react";
import { SITE_URL } from "@/lib/site-url";

type Row = { label: string; count: number };
type Stats = {
  days: number;
  totals: { pageviews: number; sessions: number; active: number; bots: number; botPageviews: number; avgSeconds: number; bounceRate: number; confStarted: number; confSubmitted: number; requests: number };
  series: { day: string; pageviews: number; sessions: number }[];
  pages: { path: string; views: number; avgSeconds: number; avgScroll: number }[];
  channels: { label: string; campaign: boolean; sessions: number; pageviews: number; avgSeconds: number; confStarted: number; requests: number }[];
  clicks: Row[]; events: Row[]; sections: Row[]; devices: Row[]; countries: Row[];
  conf: {
    steps: { id: string; count: number }[]; kinds: Row[]; effort: Row[]; options: Row[]; avgMonthly: number | null;
    billing: { toggles: number; switchers: number; monat: { started: number; submitted: number }; bedarf: { started: number; submitted: number }; leftAfterSwitch: { switched: number; left: number }; estimateAvg: number | null; estimates: Row[] };
    recent: { cid: string; at: string; upd: string; channel: string; step: string; steps: string[]; monthly: number | null; submitted: boolean; seconds: number; summary: string[] }[];
  };
};
type Campaign = { slug: string; name: string; target: string; note: string; created: string };

const STEP_NAMES: Record<string, string> = { kinds: "Auswahl Art", quantity: "Menge", effort: "Aufwand", addons: "Extras", publishing: "Veröffentlichung", consulting: "Beratung", onboarding: "Onboarding", delivery: "Lieferung", summary: "Überblick" };
const SEC_NAMES: Record<string, string> = { start: "Start", "fuer-wen": "Für wen", "so-laeuft-es": "So läuft es", leistungen: "Leistungen", referenzen: "Referenzen", probevideo: "Probevideo", preise: "Preise", zuverlaessigkeit: "Lieferzeit", kundenbereich: "Kundenbereich", faq: "FAQ", export: "Abschluss" };
const money = (n: number) => `${n.toLocaleString("de-DE")} €`;
const dur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} Min. ${s % 60} Sek.` : `${s} Sek.`);
const when = (iso: string) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

async function call(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

function Bars({ rows, total }: { rows: Row[]; total?: number }) {
  const max = total ?? Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <p className="hint">Noch keine Daten.</p>;
  return (
    <div className="an-bars">
      {rows.map((r) => (
        <div key={r.label} className="an-bar"><span>{r.label}</span><i style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} /><b>{r.count}</b></div>
      ))}
    </div>
  );
}

export default function AdminAnalytics() {
  const [view, setView] = useState<"overview" | "conf" | "links">("overview");
  const [days, setDays] = useState(30);
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await call(`/api/admin/analytics?days=${days}`);
    if (r.ok) { setS(r.data as Stats); setErr(""); } else setErr((r.data as any).error ?? "Statistik nicht ladbar.");
  }, [days]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {([["overview", "Übersicht"], ["conf", "Konfigurator-Sitzungen"], ["links", "Werbelinks"]] as const).map(([id, l]) => (
            <button key={id} className="tab" aria-selected={view === id} onClick={() => setView(id)}>{l}</button>
          ))}
        </div>
        <label className="f" style={{ margin: 0 }}><span>Zeitraum</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={1}>Letzte 24 Stunden</option><option value={7}>7 Tage</option><option value={30}>30 Tage</option><option value={90}>90 Tage</option><option value={365}>12 Monate</option>
          </select>
        </label>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      {view === "links" ? <Links channels={s?.channels ?? []} /> : !s ? <p>Lade …</p> : view === "overview" ? <Overview s={s} /> : <Conf s={s} />}
      <p className="hint" style={{ marginTop: 16 }}>Gemessen wird ohne Cookies. Ein Besucher ist ein täglich wechselnder Hash aus IP und Browser, die IP selbst wird nicht gespeichert. Eine Sitzung ist deshalb ein Besucher an einem Tag. Deine eigenen Besuche zählen nicht, solange du im Admin angemeldet bist. Bots werden ausgefiltert. Messdaten werden nach 14 Monaten über "Bereinigung" gelöscht.</p>
    </div>
  );
}

function Overview({ s }: { s: Stats }) {
  const t = s.totals;
  const max = Math.max(1, ...s.series.map((d) => d.pageviews));
  const tiles: [string, string, string?][] = [
    ["Besucher (Sitzungen)", String(t.sessions)], ["Davon aktiv", String(t.active), "mind. 3 Sek., Klick oder Scroll"], ["Seitenaufrufe", String(t.pageviews)], ["Ø Verweildauer", dur(t.avgSeconds), "pro Sitzung, nur aktive Zeit"],
    ["Absprungrate", `${t.bounceRate} %`, "ein Aufruf, unter 15 Sek., kein Klick"], ["Konfigurator gestartet", String(t.confStarted)], ["Anfragen", String(t.requests), "Konfigurator oder individuell"],
  ];
  return (
    <>
      <div className="an-tiles">{tiles.map(([l, v, h]) => <div key={l} className="an-tile"><small>{l}</small><strong>{v}</strong>{h && <em>{h}</em>}</div>)}</div>
      {t.bots > 0 && <p className="hint">Als Roboter erkannt und nicht mitgezählt: {t.bots} Besucher mit {t.botPageviews} Aufrufen (mehrere Klicks in derselben Sekunde).</p>}
      <section className="panel">
        <h2>Verlauf</h2>
        <div className="an-series" role="img" aria-label="Seitenaufrufe pro Tag">
          {s.series.map((d) => <div key={d.day} title={`${d.day}: ${d.pageviews} Aufrufe, ${d.sessions} Besucher`}><i style={{ height: `${Math.max(2, (d.pageviews / max) * 100)}%` }} /></div>)}
        </div>
        <div className="an-axis"><span>{s.series[0]?.day}</span><span>{s.series[s.series.length - 1]?.day}</span></div>
      </section>
      <section className="panel">
        <h2>Woher kommen die Besucher?</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Quelle</th><th>Besucher</th><th>Aufrufe</th><th>Ø Dauer</th><th>Konfigurator</th><th>Anfragen</th></tr></thead>
          <tbody>{s.channels.map((c) => (
            <tr key={c.label}><td>{c.label}{c.campaign && <span className="an-badge">Werbung</span>}</td><td>{c.sessions}</td><td>{c.pageviews}</td><td>{dur(c.avgSeconds)}</td><td>{c.confStarted}</td><td>{c.requests}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="panel">
        <h2>Seiten</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Seite</th><th>Aufrufe</th><th>Ø Dauer</th><th>Ø Scrolltiefe</th></tr></thead>
          <tbody>{s.pages.map((p) => <tr key={p.path}><td>{p.path}</td><td>{p.views}</td><td>{dur(p.avgSeconds)}</td><td>{p.avgScroll} %</td></tr>)}</tbody>
        </table></div>
      </section>
      <div className="grid" style={{ alignItems: "start" }}>
        <section className="panel"><h2>Geklickt</h2><Bars rows={s.clicks} /></section>
        {s.events?.length > 0 && <section className="panel"><h2>Benannte Ereignisse</h2><Bars rows={s.events} /></section>}
        <section className="panel"><h2>Abschnitte der Startseite gesehen</h2><Bars rows={s.sections.map((r) => ({ ...r, label: SEC_NAMES[r.label] ?? r.label }))} total={Math.max(1, t.sessions)} /></section>
        <section className="panel"><h2>Geräte</h2><Bars rows={s.devices} /><h3>Länder</h3><Bars rows={s.countries} /></section>
      </div>
    </>
  );
}

function Conf({ s }: { s: Stats }) {
  const c = s.conf;
  const order = Object.keys(STEP_NAMES);
  const steps = c.steps.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((x) => ({ label: STEP_NAMES[x.id] ?? x.id, count: x.count }));
  return (
    <>
      <div className="an-tiles">
        <div className="an-tile"><small>Gestartet</small><strong>{s.totals.confStarted}</strong></div>
        <div className="an-tile"><small>Abgeschickt</small><strong>{s.totals.confSubmitted}</strong></div>
        <div className="an-tile"><small>Ø Preis in der Auswahl</small><strong>{c.avgMonthly === null ? "–" : money(c.avgMonthly)}</strong><em>pro Monat</em></div>
      </div>
      <div className="grid" style={{ alignItems: "start" }}>
        <section className="panel"><h2>Wie weit kommen Besucher?</h2><Bars rows={steps} total={Math.max(1, s.totals.confStarted)} /></section>
        <section className="panel"><h2>Was wird gewählt?</h2><h3>Art</h3><Bars rows={c.kinds} /><h3>Aufwand</h3><Bars rows={c.effort} /><h3>Extras</h3><Bars rows={c.options} /></section>
      </div>
      <section className="panel">
        <h2>Abrechnung: Monatsmenge oder Nach Bedarf</h2>
        <div className="an-tiles">
          <div className="an-tile"><small>Monatsmenge</small><strong>{c.billing.monat.started}</strong><em>{c.billing.monat.submitted} abgeschickt</em></div>
          <div className="an-tile"><small>Nach Bedarf</small><strong>{c.billing.bedarf.started}</strong><em>{c.billing.bedarf.submitted} abgeschickt</em></div>
          <div className="an-tile"><small>Umschalter benutzt</small><strong>{c.billing.toggles}</strong><em>{c.billing.switchers} Besucher wählten Nach Bedarf</em></div>
          <div className="an-tile"><small>Nach Wechsel ohne Anfrage</small><strong>{c.billing.leftAfterSwitch.left}</strong><em>von {c.billing.leftAfterSwitch.switched}</em></div>
          <div className="an-tile"><small>Ø geschätzte Menge</small><strong>{c.billing.estimateAvg ?? "–"}</strong><em>Videos bei Nach Bedarf</em></div>
        </div>
        <h3>Geschätzte Menge bei Nach Bedarf</h3><Bars rows={c.billing.estimates} />
      </section>
      <section className="panel">
        <h2>Einzelne Sitzungen</h2>
        <p className="hint">Neueste zuerst. Jede Zeile ist ein Aufruf des Konfigurators, auch wenn nichts abgeschickt wurde.</p>
        {c.recent.length === 0 && <p>Noch keine Konfigurator-Sitzungen.</p>}
        {c.recent.map((r) => (
          <details key={r.cid} className="an-sess">
            <summary>
              <span>{when(r.upd)}</span><span>{r.channel}</span><span>{r.monthly === null ? "–" : money(r.monthly)}</span>
              <span>bis: {STEP_NAMES[r.step] ?? r.step}</span><span>{dur(r.seconds)}</span>{r.submitted && <span className="an-badge ok">Abgeschickt</span>}
            </summary>
            <ul>{r.summary.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="hint">Erreichte Schritte: {r.steps.map((x) => STEP_NAMES[x] ?? x).join(", ")}</p>
          </details>
        ))}
      </section>
    </>
  );
}

function Links({ channels }: { channels: Stats["channels"] }) {
  const [list, setList] = useState<Campaign[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => { call("/api/admin/campaigns").then((r) => setList((r.data as any).campaigns ?? [])); }, []);
  if (!list) return <p>Lade …</p>;

  const upd = (i: number, k: keyof Campaign, v: string) => setList(list.map((c, x) => (x === i ? { ...c, [k]: v } : c)));
  const save = async () => {
    const r = await call("/api/admin/campaigns", "PUT", { campaigns: list });
    if (r.ok) { setList((r.data as any).campaigns); setMsg({ t: "Gespeichert. Die Links gelten sofort." }); } else setMsg({ t: (r.data as any).error ?? "Speichern nicht möglich.", bad: true });
  };
  const url = (slug: string) => `${SITE_URL}/go/${slug}`;
  const copy = async (slug: string) => { await navigator.clipboard.writeText(url(slug)).catch(() => {}); setCopied(slug); setTimeout(() => setCopied(""), 1800); };
  const stat = (name: string) => channels.find((c) => c.label === name);

  return (
    <section className="panel">
      <h2>Werbelinks</h2>
      <p className="hint">Für jede Anzeige und jeden Werbepartner einen eigenen Link anlegen und genau diesen dort eintragen. Wer darüber kommt, wird in der Statistik unter dem Namen gezählt, auch über mehrere Seiten hinweg. Das Kürzel kann später nicht geändert werden, ohne dass der alte Link ins Leere läuft.</p>
      {list.length === 0 && <p>Noch keine Links.</p>}
      {list.map((c, i) => {
        const st = stat(c.name);
        return (
          <div key={i} className="an-link">
            <div className="grid">
              <label className="f"><span>Name (so erscheint er in der Statistik)</span><input value={c.name} onChange={(e) => upd(i, "name", e.target.value)} placeholder="Instagram Anzeige Mai" /></label>
              <label className="f"><span>Kürzel</span><input value={c.slug} onChange={(e) => upd(i, "slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="insta-mai" /></label>
              <label className="f"><span>Zielseite</span>
                <select value={c.target} onChange={(e) => upd(i, "target", e.target.value)}>
                  {[["/", "Startseite"], ["/konfigurator", "Konfigurator"], ["/individuelle-anfrage", "Individuelle Anfrage"], ["/#probevideo", "Startseite, Probevideo"], ["/#preise", "Startseite, Preise"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="f"><span>Notiz</span><input value={c.note} onChange={(e) => upd(i, "note", e.target.value)} placeholder="Zielgruppe, Budget, Zeitraum" /></label>
            </div>
            <div className="row" style={{ marginTop: 8, flexWrap: "wrap" }}>
              <code className="an-url">{url(c.slug || "…")}</code>
              <button className="btn ghost small" disabled={!c.slug} onClick={() => copy(c.slug)}>{copied === c.slug ? "Kopiert" : "Link kopieren"}</button>
              <button className="btn ghost small" onClick={() => setList(list.filter((_, x) => x !== i))}>Entfernen</button>
              {st && <small>{st.sessions} Besucher, {st.confStarted} im Konfigurator, {st.requests} Anfragen</small>}
            </div>
          </div>
        );
      })}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn ghost" onClick={() => setList([...list, { slug: "", name: "", target: "/", note: "", created: new Date().toISOString() }])}>Link hinzufügen</button>
        <button className="btn" onClick={save}>Speichern</button>
      </div>
      {msg && <p className={`msg ${msg.bad ? "error" : "ok"}`} role="status">{msg.t}</p>}
      <p className="hint" style={{ marginTop: 14 }}>Tipp für Werbeplattformen: Wenn du die Plattform eigene Parameter anhängen lässt, bleiben sie erhalten. Links mit <code>?utm_source=…&amp;utm_medium=…&amp;utm_campaign=…</code> direkt auf die Seite werden ebenfalls erkannt und unter der Quelle gezählt.</p>
    </section>
  );
}
