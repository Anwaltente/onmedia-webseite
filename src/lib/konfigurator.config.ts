/**
 * Konfigurator V3: ALLE Preise stehen nur hier. Es sind feste Verkaufspreise (kein Einkauf, keine Marge, keine Stufen, keine Minuten).
 * Quelle: Konfigurator_V3_Preislogik.md. Im Admin (Reiter "Konfigurator V3") änderbar, gespeichert als Überschreibung.
 */

export const PRICE_LABELS = {
  shortBase: "Kurzvideo Grundpreis (Euro)",
  longBase: "Langvideo Grundpreis (Euro)",
  longPerMinute: "Langvideo: Euro je Minute ab der zweiten",
  multiShort: "Mehrere Aufnahmen, Kurzvideo (Euro je Video)",
  multiLongPerMinute: "Mehrere Aufnahmen, Langvideo (Euro je Minute)",
  longFactor: "Langvideo-Faktor für Optionen (mal Länge durch 10)",
  effectDynamic: "Wirkung schnell, Kurzvideo (Euro)",
  effectStory: "Wirkung Geschichte, Kurzvideo (Euro)",
  subStd: "Untertitel Standard, Kurzvideo (Euro)",
  subAnim: "Untertitel animiert, Kurzvideo (Euro)",
  overlaySimpleShort: "Einblendungen einfach, Kurzvideo (Euro pauschal)",
  overlaySimpleLongPerMinute: "Einblendungen einfach, Langvideo (Euro je Minute)",
  overlayAnimShort: "Einblendungen animiert, Kurzvideo (Euro pauschal)",
  overlayAnimLongPerMinute: "Einblendungen animiert, Langvideo (Euro je Minute)",
  color: "Color Correction, Kurzvideo (Euro)",
  thumb: "Thumbnail je Stück (Euro)",
  publish: "Veröffentlichung je Video (Euro)",
  clips: "Kurzclips je Langvideo (Euro)",
  expressPct: "Express Aufschlag auf den Grundpreis (Prozent)",
  consulting: "Monatliche Beratung, Pauschale pro Monat (Euro)",
  onboardingLow: "Onboarding unter der ersten Grenze (Euro)",
  onboardingMid: "Onboarding bis zur zweiten Grenze (Euro)",
  onboardingHigh: "Onboarding darüber (Euro)",
  onboardingLowBelow: "Erste Grenze Monatspreis (Euro)",
  onboardingMidUpTo: "Zweite Grenze Monatspreis (Euro)",
  firstMonthPct: "Rabatt im ersten Monat (Prozent)",
  minMonthly: "Mindestpreis pro Monat (Euro)",
  bedarfMarkupPct: "Nach Bedarf: Aufschlag auf den Preis pro Video (Prozent)",
  bedarfMinBilling: "Nach Bedarf: Mindestabrechnung pro Monat mit Abgabe (Euro)",
  bedarfMaxPerDelivery: "Nach Bedarf: Videos pro Abgabe für die 48 Stunden Zusage (Obergrenze)",
} as const;
export type PriceKey = keyof typeof PRICE_LABELS;
export type Prices = Record<PriceKey, number>;

export const DEFAULT_PRICES: Prices = {
  shortBase: 14, longBase: 14, longPerMinute: 4, multiShort: 6, multiLongPerMinute: 1, longFactor: 3.5,
  effectDynamic: 6, effectStory: 15, subStd: 4, subAnim: 8,
  overlaySimpleShort: 4, overlaySimpleLongPerMinute: 1, overlayAnimShort: 10, overlayAnimLongPerMinute: 2.5,
  color: 6, thumb: 8, publish: 12.5, clips: 10, expressPct: 40, consulting: 75,
  onboardingLow: 50, onboardingMid: 100, onboardingHigh: 150, onboardingLowBelow: 500, onboardingMidUpTo: 1000,
  firstMonthPct: 10, minMonthly: 98,
  bedarfMarkupPct: 20, bedarfMinBilling: 100, bedarfMaxPerDelivery: 15,
};

export const KONFIGURATOR = {
  prices: DEFAULT_PRICES,
  /** Ab dieser Menge (Videos pro Monat) erscheint der Agentur-Kasten. */
  agenturVolumenAb: 20,
  defaults: { qtyShort: 7, qtyLong: 1, longMinutes: 10, platforms: ["instagram"] as string[] },
  quantity: { short: { min: 0, max: 100, presets: [7, 10, 30] }, long: { min: 0, max: 30, presets: [1, 2, 5] }, longMinutes: { min: 5, max: 120, step: 5, presets: [10, 20, 50] } },
  rounding: "euro" as "euro" | "half",
  /** Mengenrabatt: voll auf Grundpreiszeilen, halb auf Optionszeilen je Video. Kurz und Lang zusammen gezählt. */
  volumeTiers: [{ fromVideos: 30, discountPct: 5 }, { fromVideos: 60, discountPct: 10 }, { fromVideos: 100, discountPct: 15 }],
  /** kind: short = Kurzvideo-Topf, long = Langvideo-Topf. */
  platforms: [
    { id: "instagram", label: "Instagram", kind: "short" }, { id: "tiktok", label: "TikTok", kind: "short" }, { id: "yt_shorts", label: "YouTube Shorts", kind: "short" },
    { id: "youtube", label: "YouTube", kind: "long" }, { id: "website", label: "Webseite", kind: "long" }, { id: "intern", label: "Interne Firmenvideos und Schulungen", kind: "long" },
  ] as { id: string; label: string; kind: "short" | "long" }[],
  /** Persönliches Angebot (Cal.com hervorgehoben): ab diesem Gesamtpreis pro Monat, ab dieser Videozahl oder bei White Label. */
  personalOffer: { priceOver: 1000, videosFrom: 20 },
  probe: {
    maxSekunden: 60,
    PROBE_LIEFERFRIST_TEXT: "innerhalb von 3 Werktagen nach Eingang deines Materials",
  },
  links: {
    cal: "https://cal.com/on-media/15min",
    /** Eigener Instagram-Account, nur im Footer verlinkt. */
    instagram: "https://www.instagram.com/onmedia.edit/",
    whatsapp: "https://wa.me/4915205490550",
    whatsappText: "Hallo, ich komme von onmedia-edit.de und interessiere mich für White Label Schnitt.",
    whatsappProbeText: "Hallo, ich komme von onmedia-edit.de und möchte Material für mein Probevideo schicken.",
  },
};

export type KCfg = typeof KONFIGURATOR;
