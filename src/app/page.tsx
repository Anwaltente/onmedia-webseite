import type { Metadata } from "next";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";
import { SiteFooter } from "@/components/site/SiteChrome";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import HeroLoop from "@/components/site/HeroLoop";
import ReferenceTabs from "@/components/site/ReferenceTabs";
import AboutSection from "@/components/site/AboutSection";
import { LeadButton, LeadProvider } from "@/components/new/Lead";
import Packages from "@/components/new/Packages";
import Dock from "@/components/site/Dock";
import MobileMenu from "@/components/new/MobileMenu";
import { CTA, DOCK, N } from "@/lib/new-texts";
import { tx } from "@/lib/texts";
import { V2 } from "@/lib/v2-texts";
import { SITE_URL } from "@/lib/site-url";

const MENU = [
  { href: "#pakete", label: N.navPackages }, { href: "#ablauf", label: N.navFlow }, { href: "#referenzen", label: N.navRefs },
  { href: "#leistungen", label: "Leistungen" }, { href: "#ueber-mich", label: "Über mich" }, { href: "#faq", label: N.navFaq }, { href: "/kunde", label: N.navPortal },
];

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ON-Media: Social Media Videos, fertig geschnitten",
  description: "Du filmst, wir schneiden. Kostenloses Probevideo, monatlich kündbar, Entwurf in 48 Stunden.",
  alternates: { canonical: "/" },
};

export default async function NewHome() {
  const site = publicSite(await getPublished());
  const L = site.labels;
  // Nur die Beschriftungen, die die Referenzen brauchen: So gelangen keine alten Texte (Preis, Rabatt, Konfigurator) in den Seitenquelltext.
  const RL = Object.fromEntries(["igChannels", "igIntro", "igOpen", "igTitle", "refBack", "refBeforeAfter", "refChannel", "refMore", "refNext", "refPrev", "refResult", "refSince", "refTitle", "refVideo", "refWatch", "tabAria", "tabInstagram", "tabYoutube"].map((k) => [k, L[k]]));

  const ld = {
    "@context": "https://schema.org", "@type": "ProfessionalService", name: "ON-Media", url: SITE_URL, logo: `${SITE_URL}/logo.png`, image: `${SITE_URL}/logo.png`,
    description: N.sub, email: site.contact.email, telephone: site.contact.phone, areaServed: "DE", priceRange: "€€",
    address: { "@type": "PostalAddress", streetAddress: "Gödelitzer Weg 1", postalCode: "04720", addressLocality: "Döbeln", addressCountry: "DE" },
  };

  return (
    <LeadProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="shell studio nw">
        <header className="top">
          <div className="top-inner">
            <a className="brand logo-link" href="/" aria-label="ON-Media, nach oben"><Logo /><span>ON-Media</span></a>
            <nav className="site-nav" aria-label="Hauptnavigation">
              <a href="#pakete">{N.navPackages}</a>
              <a href="#ablauf">{N.navFlow}</a>
              <a href="#referenzen">{N.navRefs}</a>
              <a href="#faq">{N.navFaq}</a>
              <a href="/kunde">{N.navPortal}</a>
            </nav>
            <span className="spacer" />
            <LeadButton stelle="header" className="btn small top-cta" />
            <span className="top-theme"><ThemeToggle /></span>
            <MobileMenu links={MENU} />
          </div>
        </header>

        <main>
          <section className="hero v2 nw-hero" id="start">
            <div className="wrap nw-hero-grid">
              <div className="nw-hero-copy">
                <h1>{N.h1}</h1>
                <p className="lead">{N.sub}</p>
                <div className="hero-cta">
                  <LeadButton stelle="hero" className="btn hero-primary" />
                  <a className="btn ghost" href="#pakete">{N.seePackages}</a>
                </div>
                <ul className="hero-chips">{N.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
              </div>
              <figure className="nw-hero-vis">
                <div className="nle-panel">
                  <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{tx(L, "p_client")}</span></div>
                  <HeroLoop t={{ before: tx(L, "l_before"), after: tx(L, "l_after"), cap: [tx(L, "l_cap1"), tx(L, "l_cap2"), tx(L, "l_cap3")] }} />
                </div>
                <figcaption><b>{tx(L, "p_client")}</b>{tx(L, "p_line")}</figcaption>
              </figure>
            </div>
          </section>

          <section className="sec" id="pakete">
            <div className="wrap">
              <h2>{N.pk.title}</h2>
              <p className="lead">{N.pk.lead}</p>
              <Packages />
            </div>
          </section>

          <section className="sec" id="probevideo">
            <div className="wrap">
              <div className="nle-panel pad">
                <h2>{N.trial.title}</h2>
                <ol className="nw-steps">{N.trial.steps.map((s, i) => <li key={s.t}><b>{i + 1}</b><div><h3>{s.t}</h3><p>{s.x}</p></div></li>)}</ol>
                <p className="fine">{N.trial.note}</p>
                <LeadButton stelle="probevideo" className="btn nw-seen" />
              </div>
            </div>
          </section>

          <section className="sec" id="ablauf">
            <div className="wrap">
              <h2>{N.flow.title}</h2>
              <ol className="nw-steps nw-cols">{N.flow.steps.map((s, i) => <li key={s.t}><b>{i + 1}</b><div><h3>{s.t}</h3><p className="nw-time">{s.time}</p><p>{s.x}</p></div></li>)}</ol>
            </div>
          </section>

          <section className="sec" id="referenzen">
            <div className="wrap">
              <h2>{N.refs.title}</h2>
              <ReferenceTabs refs={site.references} channels={site.instagram} L={RL} />
            </div>
          </section>

          <section className="sec" id="leistungen">
            <div className="wrap">
              <h2>{N.services.title}</h2>
              <p className="lead">{N.services.lead}</p>
              <ul className="nw-cards three nw-svc">
                {N.services.items.map((s) => (
                  <li key={s.t} className="nle-panel pad">
                    <h3>{s.t}</h3>
                    <p>{s.x}</p>
                    {s.extra && <span className="nw-badge">{N.services.extraLabel}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="sec nw-long" id="longform">
            <div className="wrap">
              <div className="nle-panel pad">
                <h2>{N.long.title}</h2>
                <p>{N.long.text}</p>
                <LeadButton stelle="longform" interest="longform" who="longform" className="btn ghost">{N.long.button}</LeadButton>
              </div>
            </div>
          </section>

          <section className="sec" id="lieferzeiten">
            <div className="wrap">
              <h2>{N.times.title}</h2>
              <dl className="stats nw-times">{N.times.items.map((x) => <div key={x.k}><dt>{x.k}</dt><dd>{x.v}</dd></div>)}</dl>
              <p className="fine">{N.times.note}</p>
            </div>
          </section>

          <section className="sec" id="kundenbereich">
            <div className="wrap">
              <div className="nle-panel portal-band">
                <div className="pb-copy">
                  <h2>{site.portal.title}</h2>
                  <p className="lead">{site.portal.lead}</p>
                  <ol className="pb-steps">{site.portal.steps.map((x) => <li key={x}>{x}</li>)}</ol>
                  <a className="btn" href="/kunde">{site.portal.button}</a>
                </div>
                <div className="pb-demo" aria-hidden="true">
                  <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.homePortalTag}</span></div>
                  <div className="pb-board">
                    <b>{L.homePortalCol1}</b><b>{L.homePortalCol2}</b><b>{L.homePortalCol3}</b>
                    <div className="pb-card"><span>{L.homePortalCard}</span><i /></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <AboutSection a={site.about} />

          <section className="sec" id="faq">
            <div className="wrap narrow">
              <h2>{N.faq.title}</h2>
              <div className="faq-rail">
                {N.faq.items.map((f) => <details key={f.q} className="faq"><summary><i className="mk" />{f.q}</summary><p>{f.a}</p></details>)}
              </div>
            </div>
          </section>

          <section className="sec" id="abschluss">
            <div className="wrap">
              <div className="nle-panel export">
                <div className="export-body">
                  <h2>{N.end.title}</h2>
                  <div className="cta-row center"><LeadButton stelle="abschluss" className="btn nw-seen">{CTA}</LeadButton></div>
                  <p className="export-contact">
                    {site.contact.whatsapp && <a href={site.contact.whatsapp} target="_blank" rel="noopener noreferrer">{L.whatsapp}</a>}
                    {site.contact.email && <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>}
                    {site.contact.bookingUrl && <a href={site.contact.bookingUrl} target="_blank" rel="noopener noreferrer">{L.booking}</a>}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>

        <Dock items={DOCK} cta={CTA} trial={CTA} slot={<LeadButton stelle="leiste" className="btn small dock-cta dock-trial" />} />
        <SiteFooter
          dock
          site={site}
          offer={<p><LeadButton stelle="footer" className="nw-linkbtn">{CTA}</LeadButton><br /><a href="/kunde">{L.footPortal}</a></p>}
        />
      </div>
    </LeadProvider>
  );
}
