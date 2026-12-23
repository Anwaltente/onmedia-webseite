"use client";
import { useRef } from "react";
import { LeadButton } from "./Lead";
import ThemeToggle from "@/components/site/ThemeToggle";
import Logo from "@/components/site/Logo";
import { evt } from "@/lib/track";

/** Handy-Navigation: Burger in der Kopfleiste, Vollbild-Menü mit großen Links, Hauptbutton und Hell/Dunkel unten. Nur unter 900 px sichtbar. */
export default function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const close = () => dlg.current?.close();
  return (
    <>
      <button type="button" className="icon-btn nw-burger" aria-label="Menü öffnen" aria-haspopup="dialog" onClick={() => { evt("menu_open"); dlg.current?.showModal(); }}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <dialog ref={dlg} className="nw-menu" aria-label="Menü" onClick={(e) => { if (e.target === dlg.current) close(); }}>
        <div className="nw-menu-top">
          <a className="brand logo-link" href="/" onClick={close} aria-label="ON Media, nach oben"><Logo /><span>ON Media</span></a>
          <button type="button" className="icon-btn" aria-label="Menü schließen" onClick={close}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <nav aria-label="Hauptnavigation" className="nw-menu-links">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => { evt("menu_click", { ziel: l.href }); close(); }}>{l.label}</a>
          ))}
        </nav>
        <div className="nw-menu-foot" onClick={(e) => { if ((e.target as HTMLElement).closest(".btn")) close(); }}>
          <LeadButton stelle="menue" className="btn nw-menu-cta" />
          <div className="nw-menu-theme"><span>Ansicht</span><ThemeToggle /></div>
        </div>
      </dialog>
    </>
  );
}
