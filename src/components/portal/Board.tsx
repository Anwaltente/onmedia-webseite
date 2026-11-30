"use client";
import { useEffect, useRef, useState } from "react";
import type { VideoView, VideoStatus } from "@/lib/videos";

/**
 * Board mit drei Spalten (Warteschlange, In Bearbeitung, Fertig) und einem Archiv.
 * Kunde: nur lesen. Cutter und Admin: Karten ziehen oder per Knopf bewegen, Karte öffnen und bearbeiten.
 * Mobil: Reiter statt Spalten. Alle Rechte prüft zusätzlich der Server.
 */

type L = Record<string, string>;
export type Mode = "customer" | "cutter" | "admin";
const f = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
export const de = (d: string) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }) : "");
const COLS: { id: VideoStatus; key: string }[] = [{ id: "queue", key: "bQueue" }, { id: "progress", key: "bProgress" }, { id: "done", key: "bDone" }];

function Card({ v, staff, L, onOpen }: { v: VideoView; staff: boolean; L: L; onOpen: () => void }) {
  return (
    <button
      className="bd-card" data-flag={Boolean(v.flag)} draggable={staff}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", v.id); e.dataTransfer.effectAllowed = "move"; }}
      onClick={onOpen}
    >
      {staff && <small className="bd-client">{v.customerName}</small>}
      <b>{v.title}</b>
      <span className="bd-meta">
        {v.status === "done" ? `${L.bDoneOn} ${de(v.doneAt)}` : <>{v.wishDate ? <span>{L.bWish}: {de(v.wishDate)}</span> : null}<span>{L.bEta}: {de(v.estimatedDone)}</span></>}
      </span>
      <span className="bd-tags">
        {v.flag && <em className="bd-chip warn">{L.bQuestion}</em>}
        {v.express && <em className="bd-chip">{L.bExpress}</em>}
        {v.format && <em className="bd-chip soft">{v.format === "short" ? L.sFShort : L.sFLong}</em>}
      </span>
    </button>
  );
}

export default function Board({ videos, mode, archiveBefore, L, onMove, onOpen }: {
  videos: VideoView[]; mode: Mode; archiveBefore: string; L: L; onMove?: (v: VideoView, to: VideoStatus) => void; onOpen: (v: VideoView) => void;
}) {
  const staff = mode !== "customer";
  const [tab, setTab] = useState<VideoStatus>("queue");
  const [over, setOver] = useState<VideoStatus | null>(null);
  const current = videos.filter((v) => v.status !== "done" || (v.doneAt || "").slice(0, 10) >= archiveBefore);
  const archived = videos.filter((v) => v.status === "done" && (v.doneAt || "").slice(0, 10) < archiveBefore);
  if (videos.length === 0) return <p className="bd-empty">{L.bEmpty}</p>;
  return (
    <div className="bd">
      <div className="bd-tabs" role="tablist">
        {COLS.map((c) => (
          <button key={c.id} role="tab" aria-selected={tab === c.id} onClick={() => setTab(c.id)}>{L[c.key]} <b>{current.filter((v) => v.status === c.id).length}</b></button>
        ))}
      </div>
      <div className="bd-cols">
        {COLS.map((c) => {
          const items = current.filter((v) => v.status === c.id);
          return (
            <section
              key={c.id} className="bd-col" data-active={tab === c.id} data-over={over === c.id} aria-label={L[c.key]}
              onDragOver={staff ? (e) => { e.preventDefault(); setOver(c.id); } : undefined}
              onDragLeave={staff ? () => setOver(null) : undefined}
              onDrop={staff ? (e) => { e.preventDefault(); setOver(null); const v = videos.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (v && v.status !== c.id) onMove?.(v, c.id); } : undefined}
            >
              <h3>{L[c.key]} <small>{items.length}</small></h3>
              {items.length === 0 ? <p className="bd-none">{L.bEmptyCol}</p> : items.map((v) => <Card key={v.id} v={v} staff={staff} L={L} onOpen={() => onOpen(v)} />)}
            </section>
          );
        })}
      </div>
      {archived.length > 0 && (
        <details className="bd-archive">
          <summary>{L.bArchive} ({archived.length})</summary>
          <div className="bd-archive-list">{archived.map((v) => <Card key={v.id} v={v} staff={staff} L={L} onOpen={() => onOpen(v)} />)}</div>
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Karte öffnen */

const Link = ({ href }: { href: string }) => <a href={href} target="_blank" rel="noopener noreferrer">{href.length > 60 ? `${href.slice(0, 57)}…` : href}</a>;

export function VideoDialog({ v, mode, apiBase, L, onClose, onChanged, onDuplicate, startStatus }: {
  v: VideoView; mode: Mode; startStatus?: VideoStatus; apiBase?: string; L: L; onClose: () => void; onChanged: () => void; onDuplicate?: (v: VideoView) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const staff = mode !== "customer";
  const [status, setStatus] = useState<VideoStatus>(startStatus ?? v.status);
  const [format, setFormat] = useState(v.format);
  const [url, setUrl] = useState(v.downloadUrl);
  const [note, setNote] = useState(v.cutterNote);
  const [flag, setFlag] = useState(v.flag?.text ?? "");
  const [eta, setEta] = useState(v.estimatedDone);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const send = async (body: Record<string, unknown>) => {
    if (!apiBase) return;
    setBusy(true); setErr(null);
    const res = await fetch(`${apiBase}/${v.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { onChanged(); onClose(); } else setErr(data.error ?? "Das hat nicht geklappt.");
  };
  const save = () => send({ status, format: format || undefined, downloadUrl: url, cutterNote: note, estimatedDone: eta, ...(flag.trim() ? {} : v.flag ? { flag: null } : {}) });
  const askQuestion = () => flag.trim() && send({ flag: flag.trim() });
  const del = async () => {
    if (!confirm("Dieses Video endgültig löschen?")) return;
    const res = await fetch(`/api/admin/videos/${v.id}`, { method: "DELETE" });
    if (res.ok) { onChanged(); onClose(); } else setErr("Löschen hat nicht geklappt.");
  };

  return (
    <dialog ref={ref} className="bd-dialog" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="bd-title">
      <div className="bd-dialog-in">
        <header>
          <div>{staff && <small>{v.customerName}</small>}<h2 id="bd-title">{v.title}</h2></div>
          <button className="btn ghost small" onClick={onClose}>{L.bClose}</button>
        </header>

        {v.flag && <p className="callout warn"><b>{L.bQuestion}:</b> {v.flag.text}</p>}
        {v.cutterNote && !staff && <p className="callout"><b>{L.bNote}:</b> {v.cutterNote}</p>}
        {v.status === "done" && v.downloadUrl && <p><a className="btn" href={v.downloadUrl} target="_blank" rel="noopener noreferrer">{L.bDownload}</a> <small>{L.bDoneOn} {de(v.doneAt)}</small></p>}

        <dl className="bd-facts">
          <div><dt>{L.bEta}</dt><dd>{de(v.estimatedDone)}</dd></div>
          {v.wishDate && <div><dt>{L.bWish}</dt><dd>{de(v.wishDate)}</dd></div>}
          {v.format && <div><dt>{L.sFFormat}</dt><dd>{v.format === "short" ? L.sFShort : L.sFLong}{v.targetMinutes ? `, ${v.targetMinutes} min` : ""}</dd></div>}
          {v.platform && <div><dt>{L.sFPlatform}</dt><dd>{L[`plat${v.platform[0].toUpperCase()}${v.platform.slice(1)}`] ?? v.platform}</dd></div>}
          {v.express && <div><dt>{L.bExpress}</dt><dd>ja</dd></div>}
        </dl>

        <h3>{L.sFBrief}</h3>
        <p className="bd-brief">{v.briefing}</p>
        <h3>{L.sFLink}</h3>
        <p><Link href={v.rawUrl} /> <small>({v.provider})</small>{v.rawPassword && <> <br /><small>Passwort: <code>{v.rawPassword}</code></small></>}</p>
        {v.refs.length > 0 && <><h3>{L.sFRefs}</h3><ul>{v.refs.map((r) => <li key={r}><Link href={r} /></li>)}</ul></>}
        {v.extras.length > 0 && <p><b>{L.sFExtras}:</b> {v.extras.map((x) => L[`ex${x[0].toUpperCase()}${x.slice(1)}`] ?? x).join(", ")}</p>}
        {v.assets && <p><b>{L.sFAssets}:</b> {v.assets}</p>}

        {mode === "customer" && onDuplicate && <button className="btn ghost" onClick={() => { onDuplicate(v); onClose(); }}>{L.bDuplicate}</button>}

        {staff && (
          <form className="bd-edit" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <h3>Bearbeiten</h3>
            <div className="bd-seg" role="group" aria-label="Status">
              {COLS.map((c) => <button type="button" key={c.id} aria-pressed={status === c.id} onClick={() => setStatus(c.id)}>{L[c.key]}</button>)}
            </div>
            <div className="grid">
              <label className="f"><span>Format (für den Zähler nötig)</span>
                <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)}><option value="">offen</option><option value="short">{L.sFShort}</option><option value="long">{L.sFLong}</option></select></label>
              <label className="f"><span>Voraussichtlich fertig bis</span><input type="date" value={eta} onChange={(e) => setEta(e.target.value)} /></label>
            </div>
            <label className="f"><span>Link zum fertigen Video (https, Pflicht für Fertig)</span><input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></label>
            <label className="f"><span>Kurzer Hinweis an den Kunden (kein Chat)</span><textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></label>
            <label className="f"><span>Rückfrage, wenn Material fehlt</span><input value={flag} maxLength={300} onChange={(e) => setFlag(e.target.value)} placeholder="Was fehlt?" /></label>
            {err && <p className="error" role="alert">{err}</p>}
            <div className="cta-row">
              <button className="btn" disabled={busy}>Speichern</button>
              <button type="button" className="btn ghost" disabled={busy || !flag.trim()} onClick={askQuestion}>Rückfrage senden</button>
              {mode === "admin" && <button type="button" className="btn ghost" onClick={del}>Löschen</button>}
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
