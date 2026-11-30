import type { Metadata } from "next";
import { activeConfig } from "@/lib/active-config";
import { getPublished } from "@/lib/config-store";
import { publicConfig } from "@/lib/sanitize";
import { defaultSelection } from "@/lib/seed";
import { publicSite, type HomeSectionId } from "@/lib/site";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import MiniEstimate from "@/components/site/MiniEstimate";
import HeroStudio from "@/components/site/HeroStudio";
import FlowTimeline from "@/components/site/FlowTimeline";
import ServiceTracks from "@/components/site/ServiceTracks";
import ReferenceTabs from "@/components/site/ReferenceTabs";
import DeliveryBars from "@/components/site/DeliveryBars";
import ExportPanel from "@/components/site/ExportPanel";
import Dock from "@/components/site/Dock";
import { SITE_URL } from "@/lib/site-url";
import AudienceTabs from "@/components/site/AudienceTabs";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.home;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/" }, openGraph: { title: seo.title, description: seo.description, images: seo.image ? [seo.image] : undefined } };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  // Die Vorschau des Entwurfs gibt es nur mit Admin-Sitzung. Sonst gilt die veröffentlichte Fassung.
  const { config, isPreview } = await activeConfig(preview === "1");
  const site = publicSite(config);
  const pub = publicConfig(config);
  const initial = defaultSelection(config);
  const q = pub.quantity.short;

  const hasProof = site.references.length + site.instagram.length + site.testimonials.length + site.stats.length > 0;
  const shown = site.sections.filter((x) => x.id !== "proof" || hasProof);
  const L = site.labels;
  const DOCK: Record<HomeSectionId, [string, string]> = {
    hero: ["start", L.dockHero], audience: ["fuer-wen", L.dockAudience], flow: ["so-laeuft-es", L.dockFlow], services: ["leistungen", L.dockServices],
    proof: ["referenzen", L.dockProof], reliability: ["zuverlaessigkeit", L.dockReliability], portal: ["kundenbereich", L.dockPortal], faq: ["faq", L.dockFaq], cta: ["export", L.dockCta],
  };
  const t = site.terms;

  const sections: Record<HomeSectionId, React.ReactNode> = {
    hero: (
      <section className="hero" id="start" key="hero">
        <div className="wrap">
          <h1>{site.hero.title}</h1>
          <p className="lead">{site.hero.sub}</p>
          <ul className="chips" aria-label="Kurz gesagt">
            <li>{L.heroChip1}</li><li>{L.heroChip2}</li><li>{L.heroChip3}</li>
          </ul>
          <div className="hero-grid">
            <HeroStudio L={L} />
            <div className="hero-side">
              <MiniEstimate initial={initial} min={q.min} max={q.max} label={site.hero.miniLabel} note={site.hero.miniNote} button={site.hero.miniButton} minMonthly={config.settings.minMonthly.value} L={L} />
              {site.promos.trial.enabled
                ? <a className="trial" href="/individuelle-anfrage?probe=1"><b>{site.promos.trial.label}</b><span>{site.hero.trialCta} →</span></a>
                : <a className="trial" href="/individuelle-anfrage"><b>{site.hero.custom}</b><span>→</span></a>}
            </div>
          </div>
        </div>
      </section>
    ),
    audience: (
      <section className="sec" id="fuer-wen" key="audience">
        <div className="wrap"><h2>{site.audience.title}</h2><AudienceTabs items={site.audience.items} /></div>
      </section>
    ),
    flow: (
      <section className="sec flow-sec" id="so-laeuft-es" key="flow">
        <div className="wrap"><h2>{site.flow.title}</h2></div>
        <div className="wrap"><FlowTimeline steps={site.flow.steps} hours={t.starterFirstDraftHours} L={L} /></div>
      </section>
    ),
    services: (
      <section className="sec" id="leistungen" key="services">
        <div className="wrap"><h2>{site.services.title}</h2><ServiceTracks items={site.services.items} title={L.trackTitle} /></div>
      </section>
    ),
    proof: (
      <section className="sec" id="referenzen" key="proof">
        <div className="wrap">
          <h2>{site.proof.title}</h2>
          {site.stats.length > 0 && (
            <dl className="stats">
              {site.stats.map((x) => <div key={x.id}><dt>{x.label}</dt><dd>{x.value}</dd>{x.asOf && <small>Stand {x.asOf}</small>}</div>)}
            </dl>
          )}
          <ReferenceTabs refs={site.references} channels={site.instagram} L={L} />
          {site.testimonials.length > 0 && (
            <div className="quotes">
              {site.proof.testimonialsTitle && <h3>{site.proof.testimonialsTitle}</h3>}
              {site.testimonials.map((x) => (
                <blockquote key={x.id}><p>{x.quote}</p><footer>{[x.name, x.role, x.company].filter(Boolean).join(", ")}</footer></blockquote>
              ))}
            </div>
          )}
        </div>
      </section>
    ),
    reliability: (
      <section className="sec" id="zuverlaessigkeit" key="reliability">
        <div className="wrap">
          <h2>{site.reliability.title}</h2>
          <p className="lead">{site.reliability.promise}</p>
          <div className="nle-panel pad"><DeliveryBars t={t} L={L} /></div>
          <p className="tags big" style={{ marginTop: 16 }}>{site.reliability.extra.map((x) => <span key={x}>{x}</span>)}</p>
          <p className="fine">{site.reliability.note}</p>
        </div>
      </section>
    ),
    portal: (
      <section className="sec" id="kundenbereich" key="portal">
        <div className="wrap">
          <div className="nle-panel portal-band">
            <div className="pb-copy">
              <h2>{site.portal.title}</h2>
              <ul className="chips">{site.portal.points.map((x) => <li key={x}>{x}</li>)}</ul>
              <a className="btn" href="/kunde">{site.portal.button}</a>
            </div>
            <div className="pb-demo" aria-hidden="true">
              <div className="nle-title"><span className="dots"><i /><i /><i /></span><span>{L.homePortalTag}</span></div>
              <div className="pb-rows">
                <div><span>{L.homePortalMonth}</span><i style={{ ["--w" as string]: "62%" }} /></div>
                <div><span>{L.homePortalNext}</span><i style={{ ["--w" as string]: "38%" }} /></div>
                <div><span>{L.homePortalTerm}</span><i style={{ ["--w" as string]: "80%" }} /></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    ),
    faq: (
      <section className="sec" id="faq" key="faq">
        <div className="wrap narrow">
          <h2>{site.faq.title}</h2>
          <div className="faq-rail">
            {site.faq.items.map((f) => (
              <details key={f.id} className="faq"><summary><i className="mk" />{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
        </div>
      </section>
    ),
    cta: (
      <section className="sec" id="export" key="cta">
        <div className="wrap"><ExportPanel title={site.cta.title} primary={site.cta.primary} secondary={site.cta.secondary} L={L} contact={{ email: site.contact.email, whatsapp: site.contact.whatsapp, bookingUrl: site.contact.bookingUrl }} /></div>
      </section>
    ),
  };

  // Strukturierte Daten für Suchmaschinen: Firma und häufige Fragen (nur sichtbare Inhalte).
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService", name: "ON-Media", url: SITE_URL, logo: `${SITE_URL}/logo.png`, image: `${SITE_URL}/logo.png`,
        description: site.seo.home.description, email: site.contact.email, telephone: site.contact.phone, areaServed: "DE", priceRange: "€€",
        address: { "@type": "PostalAddress", streetAddress: "Gödelitzer Weg 1", postalCode: "04720", addressLocality: "Döbeln", addressCountry: "DE" },
      },
      ...(site.faq.items.length ? [{ "@type": "FAQPage", mainEntity: site.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    ],
  };

  return (
    <div className="shell studio">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      {isPreview && <div className="preview-banner">Vorschau des Entwurfs, nur für dich sichtbar.</div>}
      <SiteHeader site={site} studio />
      <main>{shown.map((s) => sections[s.id])}</main>
      <SiteFooter site={site} dock />
      <Dock items={shown.map((s) => ({ id: DOCK[s.id][0], label: DOCK[s.id][1] }))} cta={site.hero.primary} />
    </div>
  );
}

