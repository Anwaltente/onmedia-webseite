import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import type { SiteConfig } from "@/lib/site";
import TrackLink from "@/components/TrackLink";
import { KONFIGURATOR as K } from "@/lib/konfigurator.config";

/** Kopf mit Banner (falls aktiv), Navigation und immer sichtbarem Hauptbutton. */
export function SiteHeader({ site, studio }: { site: SiteConfig; studio?: boolean }) {
  const b = site.promos.banner;
  return (
    <>
      {b.enabled && (
        <div className="promo" role="note">
          {b.text} {b.linkUrl && <a href={b.linkUrl}>{b.linkLabel || "Mehr"}</a>}
        </div>
      )}
      <header className="top">
        <div className="top-inner">
          <a className="brand logo-link" href="/" aria-label="ON-Media, zur Startseite"><Logo /><span>ON-Media</span></a>
          <nav className="site-nav" aria-label="Hauptnavigation">
            <a href="/#so-laeuft-es">{site.labels.navFlow}</a>
            <a href="/#leistungen">{site.labels.navTracks}</a>
            <a href="/#referenzen">{site.labels.navRefs}</a>
            <a href="/#faq">{site.labels.navFaq}</a>
            <a href="/kunde">{site.labels.navPortal}</a>
          </nav>
          <span className="spacer" />
          <a className="btn small ghost top-cta" href="/konfigurator">{site.hero.primary}</a>
          <ThemeToggle />
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ site, dock, offer }: { site: SiteConfig; dock?: boolean; offer?: React.ReactNode }) {
  const c = site.contact;
  return (
    <footer className="foot" style={dock ? { paddingBottom: 72 } : undefined}>
      <div className="foot-inner">
        <div>
          <a className="brand logo-link" href="/"><Logo size={32} /><span>ON-Media</span></a>
          <p>{site.labels.footTagline}</p>
        </div>
        <div>
          <strong>{site.labels.footContact}</strong>
          <p><a href={`mailto:${c.email}`}>{c.email}</a><br />{c.phone}</p>
          <p>
            {c.whatsapp && <a href={c.whatsapp} target="_blank" rel="noopener noreferrer">{site.labels.whatsapp}</a>}
            {c.whatsapp && c.bookingUrl && " · "}
            {c.bookingUrl && <a href={c.bookingUrl} target="_blank" rel="noopener noreferrer">{site.labels.booking}</a>}
          </p>
          <p><TrackLink href={K.links.instagram} newTab name="ownInstagramClick" data={{ ort: "footer" }}>{site.labels.footInstagram}</TrackLink></p>
          {c.social.length > 0 && <p>{c.social.map((s, i) => <span key={s.url}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</p>}
        </div>
        <div>
          <strong>{site.labels.footOffer}</strong>
          {offer ?? <p><a href="/konfigurator">{site.labels.footPrice}</a><br /><a href="/individuelle-anfrage">{site.labels.footCustom}</a><br /><a href="/kunde">{site.labels.footPortal}</a></p>}
        </div>
        <div>
          <strong>{site.labels.footLegal}</strong>
          <p><a href="/impressum">{site.labels.footImprint}</a><br /><a href="/datenschutz">{site.labels.footPrivacy}</a><br /><a href="/agb">{site.labels.footTerms}</a><br /><a href="/datenschutz#cookies">{site.labels.footCookies}</a></p>
        </div>
      </div>
    </footer>
  );
}

/** Rahmen für Unterseiten (Rechtstexte, Danke, Individuelle Anfrage). */
export function SitePage({ site, children, wide }: { site: SiteConfig; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="shell">
      <SiteHeader site={site} />
      <main className="page" style={wide ? { maxWidth: 760 } : undefined}>{children}</main>
      <SiteFooter site={site} />
    </div>
  );
}
