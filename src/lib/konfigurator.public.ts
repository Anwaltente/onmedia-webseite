import { KONFIGURATOR as K } from "./konfigurator.config";
import { waHref } from "./v2-texts";
import { visibleOptions } from "./pricing-v2";

/** Was der Browser vom Konfigurator V2 bekommt: Beschriftungen und Struktur, nie Preise, Einkauf, Marge oder Minuten. */
export function publicCatalog() {
  return {
    flags: { baukasten: K.flags.AUFWAND_BAUKASTEN, agenturTrigger: K.flags.AGENTUR_VOLUMEN_TRIGGER },
    agenturVolumenAb: K.agenturVolumenAb,
    minMonthly: K.minMonthly,
    defaults: K.defaults,
    quantity: K.quantity,
    material: K.material.filter((m) => m.enabled).map(({ id, label, info }) => ({ id, label, info })),
    options: visibleOptions().map(({ id, group, label, info, more, exclusive }) => ({ id, group, label, info, more: !!more, exclusive: exclusive ?? null })),
    groups: K.groups,
    looks: K.looks,
    nutzung: K.nutzung,
    platforms: K.platforms,
    links: { cal: K.links.cal, whatsapp: waHref(K.links.whatsapp, K.links.whatsappText), whatsappProbe: waHref(K.links.whatsapp, K.links.whatsappProbeText) },
    probe: { deadline: K.probe.PROBE_LIEFERFRIST_TEXT, maxSekunden: K.probe.maxSekunden },
  };
}
export type Catalog = ReturnType<typeof publicCatalog>;
