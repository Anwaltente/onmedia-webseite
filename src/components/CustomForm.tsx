"use client";
import { useState } from "react";
import { makeT } from "@/lib/text";
import { newId, send } from "@/lib/track";

/** Individuelle Anfrage ohne Preis: Freitext und Kontaktdaten. */
export default function CustomForm({ consent, ui }: { consent: string; ui: Record<string, string> }) {
  const t = makeT(ui);
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", message: "", consent: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: "name" | "company" | "email" | "phone" | "message" | "website") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/custom", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contact: f, website: f.website }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("formError"));
      send({ t: "ev", pid: newId(), k: "submit", path: "/individuelle-anfrage", label: "Individuelle Anfrage" });
      window.location.href = "/danke";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("formError"));
      setBusy(false);
    }
  };

  const [before, after] = [consent.split("Datenschutzerklärung")[0], consent.split("Datenschutzerklärung")[1] ?? "."];
  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="c-msg">{t("customMessageLabel")}</label><textarea id="c-msg" required value={f.message} onChange={set("message")} /></div>
      <div className="field"><label htmlFor="c-name">{t("fName")}</label><input id="c-name" autoComplete="name" required value={f.name} onChange={set("name")} /></div>
      <div className="field"><label htmlFor="c-company">{t("fCompany")} <span>{t("fOptional")}</span></label><input id="c-company" autoComplete="organization" value={f.company} onChange={set("company")} /></div>
      <div className="field"><label htmlFor="c-mail">{t("fMail")}</label><input id="c-mail" type="email" autoComplete="email" required value={f.email} onChange={set("email")} /></div>
      <div className="field"><label htmlFor="c-phone">{t("fPhone")} <span>{t("fOptional")}</span></label><input id="c-phone" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} /></div>
      <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} /></label></div>
      <label className="check">
        <input type="checkbox" checked={f.consent} onChange={(e) => setF((s) => ({ ...s, consent: e.target.checked }))} />
        <span>{before}<a href="/datenschutz" target="_blank">Datenschutzerklärung</a>{after}</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="nav" style={{ marginTop: 6 }}><button type="submit" className="btn" disabled={busy}>{busy ? t("formSending") : t("formSubmit")}</button></div>
    </form>
  );
}
