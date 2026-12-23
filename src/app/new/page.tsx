import type { Metadata } from "next";
import { activeConfig } from "@/lib/active-config";
import { getPublished } from "@/lib/config-store";
import { publicConfig } from "@/lib/sanitize";
import { defaultSelection } from "@/lib/seed";
import { publicSite, type HomeSectionId } from "@/lib/site";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import FlowShowcase from "@/components/site/FlowShowcase";
import HeroLoop from "@/components/site/HeroLoop";
import MiniEstimate from "@/components/site/MiniEstimate";
import { fromPerVideo } from "@/lib/pricing-v3";
import TrackLink from "@/components/TrackLink";
import { V2, waHref } from "@/lib/v2-texts";
import { tx } from "@/lib/texts";
import { loadCfg } from "@/lib/konfigurator.store";
import ServiceTracks from "@/components/site/ServiceTracks";
import ReferenceTabs from "@/components/site/ReferenceTabs";
import DeliveryBars from "@/components/site/DeliveryBars";
import ExportPanel from "@/components/site/ExportPanel";
import Dock from "@/components/site/Dock";
import { SITE_URL } from "@/lib/site-url";
import AudienceTabs from "@/components/site/AudienceTabs";
import AboutSection from "@/components/site/AboutSection";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.home;
  return { title: seo.title, description: seo.description, robots: { index: false, follow: false, nocache: true }, openGraph: { title: seo.title, description: seo.description, images: seo.image ? [seo.image] : undefined } };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  // Die Vorschau des Entwurfs gibt es nur mit Admin-Sitzung. Sonst gilt die veröffentlichte Fassung.
  const { config, isPreview } = await activeConfig(preview === "1");
  const site = publicSite(config);
  const pub = publicConfig(config);
  const initial = defaultSelection(config);
  const q = pub.quantity.short;
  const K = await loadCfg();
  const L = site.labels;
  // Zahlen aus den Preisen in Texte einsetzen, damit Seite und Admin nicht auseinanderlaufen
  const nums: Record<string, string> = { einfachN: String(K.defaults.qtyShort), bedarfMin: String(K.prices.bedarfMinBilling), bedarfMax: String(K.prices.bedarfMaxPerDelivery), einrichtungAb: String(K.prices.onboardingLow) };
  const fillNums = (s: string) => Object.entries(nums).reduce((a, [k, v]) => a.split(`{${k}}`).join(v), s);
  site.faq.items = site.faq.items.map((x) => ({ ...x, q: fillNums(x.q), a: fillNums(x.a) }));
  site.pricing = { ...site.pricing, facts: site.pricing.facts.map(fillNums), note: fillNums(site.pricing.note) };
  site.reliability = { ...site.reliability, included: site.reliability.included.map(fillNums), note: fillNums(site.reliability.note) };
  const offer = K.prices.firstMonthPct > 0 ? tx(L, "h_offer", { pct: String(K.prices.firstMonthPct).replace(".", ","), frist: tx(L, "h_offer_frist") }) : "";

  const hasProof = site.references.length + site.instagram.length + site.testimonials.length + site.stats.length > 0;
  const ORDER: HomeSectionId[] = ["hero", "trial", "flow", "proof", "audience", "services", "pricing", "reliability", "portal", "about", "faq", "cta"];
  const rank = (id: HomeSectionId) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
  const shown = site.sections.filter((x) => (x.id !== "proof" || hasProof) && (x.id !== "trial" || site.promos.trial.enabled)).sort((a, b) => rank(a.id) - rank(b.id));
  const teaser = site.references.find((r) => r.id === "driftbrothers" && r.thumb) ?? site.references.find((r) => r.thumb);
  const DOCK: Record<HomeSectionId, [string, string]> = {
    hero: ["start", L.dockHero], audience: ["fuer-wen", L.dockAudience], flow: ["so-laeuft-es", L.dockFlow], services: ["leistungen", L.dockServices],
    proof: ["referenzen", L.dockProof], reliability: ["zuverlaessigkeit", L.dockReliability], portal: ["kundenbereich", L.dockPortal], trial: ["probevideo", L.dockTrial], pricing: ["preise", L.dockPricing], about: ["ueber-mich", site.about.title], faq: ["faq", L.dockFaq], cta: ["export", L.dockCta],
  };
  const t = site.terms;

  const sections: Record<HomeSectionId, React.ReactNode> = {
    hero: (
      <section className="hero v2" id="start" key="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1>{tx(L, "h_headline", { perVideo: fromPerVideo(K).toLocaleString("de-DE") })}</h1>
            <p className="lead">{tx(L, "h_sub")}</p>
            <div className="hero-cta">
              <TrackLink className="btn hero-primary" href="/konfigurator" name="heroCtaClick" data={{ ziel: "preis" }}>{tx(L, "h_price")}</TrackLink>
              <TrackLink className="btn ghost" href="/konfigurator" name="heroCtaClick" data={{ ziel: "probe" }}>{tx(L, "h_probe")}</TrackLink>
            </div>
            <p className="hero-norisk">{tx(L, "h_norisk")}</p>
            {offer && <p className="hero-offer">{offer}</p>}
            <ul className="hero-chips">{["h_chip1", "h_chip2", "h_chip3"].map((k) => <li key={k}>{tx(L, k)}</li>)}</ul>
          </div>
          <div className="hero-visual">
            <HeroLoop t={{ before: tx(L, "l_before"), after: tx(L, "l_after"), cap: [tx(L, "l_cap1"), tx(L, "l_cap2"), tx(L, "l_cap3")] }} />
            <ol className="hero-mini">{["h_mini1", "h_mini2", "h_mini3"].map((k, i) => <li key={k}><b>{i + 1}</b>{tx(L, k)}</li>)}</ol>
          </div>
        </div>
        <div className="wrap">
          <div className="proof-strip">
            {teaser && <a className="ps-img" href="#referenzen" aria-label={`${teaser.client || teaser.title}: zu den Referenzen`}><img src={V2.heroLoop.posterSmall} alt="" width={480} height={720} loading="lazy" decoding="async" /><span><b>{tx(L, "p_client")}</b>{tx(L, "p_line")}</span></a>}
            <ul className="ps-logos" aria-label="Kunden">{["p_logo1", "p_logo2", "p_logo3", "p_logo4"].map((k) => <li key={k}>{tx(L, k)}</li>)}</ul>
          </div>
          <p className="hero-foot">{tx(L, "h_foot")}</p>
        </div>
      </section>
    ),
    audience: (
      <section className="sec" id="fuer-wen" key="audience">
        <div className="wrap"><h2>{site.audience.title}</h2><AudienceTabs agencyT={{ text: tx(L, "a_text"), cal: tx(L, "a_cal"), whatsapp: tx(L, "a_wa") }} items={site.audience.items} links={{ cal: K.links.cal, whatsapp: waHref(K.links.whatsapp, K.links.whatsappText) }} /></div>
      </section>
    ),
    flow: (
      <section className="sec flow-sec" id="so-laeuft-es" key="flow">
        <div className="wrap"><h2>{tx(L, "f_title")}</h2><p className="lead">{tx(L, "f_lead")}</p><FlowShowcase steps={[1, 2, 3].map((n) => ({ title: tx(L, `f_s${n}_title`), time: tx(L, `f_s${n}_time`), text: tx(L, `f_s${n}_text`), points: [1, 2, 3].map((m) => tx(L, `f_s${n}_p${m}`)) }))} /></div>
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
          <div className="rel-corr"><h3>{L.relCorrTitle}</h3><p>{site.reliability.correction}</p></div>
          <h3 className="rel-extra">{site.reliability.extraTitle}</h3>
          <p className="tags big">{site.reliability.extra.map((x) => <span key={x}>{x}</span>)}</p>
          <p className="fine">{site.reliability.note}</p>
        </div>
      </section>
    ),
    trial: site.promos.trial.enabled ? (
      <section className="sec" id="probevideo" key="trial">
        <div className="wrap">
          <div className="nle-panel trial-band trial-teaser">
            <div className="tb-head">
              <h2>{site.trial.title}</h2>
              <p className="lead">{site.trial.lead}</p>
            </div>
            <p className="tb-note">{site.promos.trial.terms}</p>
            <div className="tb-foot">
              <TrackLink className="btn" href="/konfigurator" name="probeClick" data={{ ort: "abschnitt" }}>{site.trial.button}</TrackLink>
            </div>
          </div>
        </div>
      </section>
    ) : null,
    pricing: (
      <section className="sec" id="preise" key="pricing">
        <div className="wrap">
          <h2>{site.pricing.title}</h2>
          <p className="lead">{site.pricing.lead}</p>
          <ul className="chips big">{site.pricing.facts.map((x) => <li key={x}>{x}</li>)}</ul>
          <MiniEstimate min={Math.max(1, q.min)} max={q.max} label={site.hero.miniLabel} note={site.hero.miniNote} button={site.hero.miniButton} tiers={K.volumeTiers.map((t) => t.fromVideos)} L={L} />
          <p className="fine">{site.pricing.note} <a href="/individuelle-anfrage">{L.pricingCustom}</a></p>
        </div>
      </section>
    ),
    portal: (
      <section className="sec" id="kundenbereich" key="portal">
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
    ),
    about: <AboutSection key="about" a={site.about} />,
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
        <div className="wrap"><ExportPanel title={site.cta.title} primary={site.cta.primary} secondary={site.cta.secondary} secondaryHref={site.promos.trial.enabled ? "/konfigurator" : "/individuelle-anfrage"} L={L} contact={{ email: site.contact.email, whatsapp: site.contact.whatsapp, bookingUrl: site.contact.bookingUrl }} /></div>
      </section>
    ),
  };

  // Strukturierte Daten für Suchmaschinen: Firma und häufige Fragen (nur sichtbare Inhalte).
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService", name: "ON Media", url: SITE_URL, logo: `${SITE_URL}/logo.png`, image: `${SITE_URL}/logo.png`,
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
      <Dock items={shown.map((s) => ({ id: DOCK[s.id][0], label: DOCK[s.id][1] }))} cta={tx(L, "h_price")} trial={tx(L, "h_probeShort")} />
    </div>
  );
}

