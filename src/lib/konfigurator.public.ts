import { KONFIGURATOR as K, type KCfg } from "./konfigurator.config";
import { waHref } from "./v2-texts";

/** Was der Browser vom Konfigurator bekommt: Struktur und Beschriftungen, Mindestpreis. Preise kommen nur als berechnete Beträge vom Server. */
export function publicCatalog(c: KCfg = K) {
  return {
    agenturVolumenAb: K.agenturVolumenAb,
    minMonthly: c.prices.minMonthly,
    bedarf: { markupPct: c.prices.bedarfMarkupPct, minBilling: c.prices.bedarfMinBilling, maxPerDelivery: c.prices.bedarfMaxPerDelivery },
    personalOffer: K.personalOffer,
    defaults: K.defaults,
    quantity: K.quantity,
    platforms: K.platforms,
    links: { cal: K.links.cal, waBase: K.links.whatsapp, whatsapp: waHref(K.links.whatsapp, K.links.whatsappText), whatsappProbe: waHref(K.links.whatsapp, K.links.whatsappProbeText) },
    probe: { deadline: K.probe.PROBE_LIEFERFRIST_TEXT, maxSekunden: K.probe.maxSekunden },
  };
}
export type Catalog = ReturnType<typeof publicCatalog>;
