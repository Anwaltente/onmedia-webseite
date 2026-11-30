"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { VideoView, VideoStatus } from "@/lib/videos";
import Board, { VideoDialog, type Mode } from "./Board";

/** Gemeinsame Logik für Cutter Board und Admin Gesamtboard: laden, ziehen, öffnen, bearbeiten. */

type L = Record<string, string>;
type Customer = { id: string; name: string; short?: number; long?: number; bookedShort?: number; bookedLong?: number };

async function call(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

export function StaffBoard({ L, mode, loadUrl, patchBase, filtersExtra }: { L: L; mode: Exclude<Mode, "customer">; loadUrl: string; patchBase: string; filtersExtra?: boolean }) {
  const [videos, setVideos] = useState<VideoView[] | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cutters, setCutters] = useState<{ id: string; name: string }[]>([]);
  const [fc, setFc] = useState("");
  const [fu, setFu] = useState("");
  const [fs, setFs] = useState("");
  const [open, setOpen] = useState<{ v: VideoView; start?: VideoStatus } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; mustChange: boolean } | null>(null);

  const url = useMemo(() => {
    if (mode !== "admin") return loadUrl;
    const q = new URLSearchParams();
    if (fc) q.set("customerId", fc);
    if (fu) q.set("cutterId", fu);
    if (fs) q.set("status", fs);
    return `${loadUrl}?${q}`;
  }, [loadUrl, mode, fc, fu, fs]);

  const load = useCallback(async () => {
    const r = await call(url);
    if (r.ok) { setVideos(r.data.videos); setCustomers(r.data.customers ?? []); setCutters(r.data.cutters ?? []); setMe(r.data.me ?? null); } else setMsg(r.data.error ?? "Laden hat nicht geklappt.");
  }, [url]);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const move = async (v: VideoView, to: VideoStatus) => {
    // Fertig braucht Link und Format: dann erst die Karte öffnen.
    if (to === "done" && (!v.downloadUrl || !v.format)) return setOpen({ v, start: "done" });
    const r = await call(`${patchBase}/${v.id}`, "PATCH", { status: to });
    if (r.ok) { setMsg(null); load(); } else setMsg(r.data.error ?? "Das hat nicht geklappt.");
  };
  const bump = async (customerId: string, kind: "short" | "long") => {
    const r = await call("/api/cutter/counter", "POST", { customerId, kind });
    if (r.ok) load(); else setMsg(r.data.error ?? "Das hat nicht geklappt.");
  };
  const first = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }).slice(0, 8) + "01";
  const shown = mode === "cutter" && fc ? (videos ?? []).filter((v) => v.customerId === fc) : videos;

  return (
    <div className="pt">
      <div className="pt-head">
        <div><h1>{mode === "cutter" ? `Hallo ${me?.name ?? ""}` : "Gesamtboard"}</h1><p className="pt-sub">{mode === "cutter" ? "Ziehe Karten oder öffne sie. Fertig braucht den Link zum fertigen Video." : "Alle Kunden. Ziehe Karten oder öffne sie."}</p></div>
      </div>
      <div className="pt-videos-bar">
        <label className="f"><span>Kunde</span><select value={fc} onChange={(e) => setFc(e.target.value)}><option value="">Alle</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {filtersExtra && <label className="f"><span>Cutter</span><select value={fu} onChange={(e) => setFu(e.target.value)}><option value="">Alle</option>{cutters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        {filtersExtra && <label className="f"><span>Status</span><select value={fs} onChange={(e) => setFs(e.target.value)}><option value="">Alle</option><option value="queue">{L.bQueue}</option><option value="progress">{L.bProgress}</option><option value="done">{L.bDone}</option></select></label>}
      </div>
      {msg && <p className="error" role="alert">{msg}</p>}
      {shown === null ? <p className="fine">Lädt …</p> : <Board videos={shown} mode={mode} archiveBefore={first} L={L} onMove={move} onOpen={(v) => setOpen({ v })} />}
      {open && <VideoDialog key={open.v.id} v={open.v} startStatus={open.start} mode={mode} apiBase={patchBase} L={L} onClose={() => setOpen(null)} onChanged={load} />}
      {mode === "cutter" && customers.length > 0 && (
        <section className="nle-panel pt-card">
          <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>Zähler diesen Monat</span></div>
          <div className="pt-body">
            <ul className="st-counter">
              {customers.map((c) => (
                <li key={c.id}><b>{c.name}</b>
                  <span>Kurz {c.short ?? 0}{c.bookedShort ? ` von ${c.bookedShort}` : ""}<button className="btn small" onClick={() => bump(c.id, "short")} aria-label={`Kurzvideo bei ${c.name} zählen`}>+1</button></span>
                  <span>Lang {c.long ?? 0}{c.bookedLong ? ` von ${c.bookedLong}` : ""}<button className="btn small" onClick={() => bump(c.id, "long")} aria-label={`Langvideo bei ${c.name} zählen`}>+1</button></span>
                </li>
              ))}
            </ul>
            <p className="fine">Auf Fertig zu setzen zählt automatisch einmal. Nutze das Plus nur für Videos, die nicht über das Board liefen.</p>
          </div>
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Anmeldung und Passwort */

export function RoleLogin({ title, intro, endpoint, L }: { title: string; intro: string; endpoint: string; L: L }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await call(endpoint, "POST", { email, password: pw });
    if (r.ok) router.refresh(); else { setErr(r.data.error ?? "Das hat nicht geklappt."); setBusy(false); }
  };
  return (
    <div className="nle-panel pt-narrow">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{title}</span></div>
      <form className="pt-form" onSubmit={submit}>
        <h1>{title}</h1><p>{intro}</p>
        <div className="field"><label htmlFor="rl-mail">{L.pEmail}</label><input id="rl-mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="rl-pw">{L.pPassword}</label><input id="rl-pw" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? L.pLoginBusy : L.pLoginBtn}</button>
      </form>
    </div>
  );
}

export function SetPassword({ title, text, endpoint, body, L, done }: { title: string; text: string; endpoint: string; body?: Record<string, unknown>; L: L; done?: (to?: string) => void }) {
  const router = useRouter();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a !== b) return setErr(L.pPwMismatch);
    setBusy(true); setErr(null);
    const r = await call(endpoint, "POST", { ...body, password: a });
    if (r.ok) { if (done) done(r.data.to); else router.refresh(); } else { setErr(r.data.error ?? "Das hat nicht geklappt."); setBusy(false); }
  };
  return (
    <div className="nle-panel pt-narrow">
      <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{title}</span></div>
      <form className="pt-form" onSubmit={submit}>
        <h1>{title}</h1><p>{text}</p>
        <div className="field"><label htmlFor="sp-a">{L.pPwNew}</label><input id="sp-a" type="password" autoComplete="new-password" minLength={10} required value={a} onChange={(e) => setA(e.target.value)} /></div>
        <div className="field"><label htmlFor="sp-b">{L.pPwRepeat}</label><input id="sp-b" type="password" autoComplete="new-password" minLength={10} required value={b} onChange={(e) => setB(e.target.value)} /></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{L.pPwSave}</button>
      </form>
    </div>
  );
}

export async function logoutCutter() { await call("/api/cutter/logout", "POST"); }
