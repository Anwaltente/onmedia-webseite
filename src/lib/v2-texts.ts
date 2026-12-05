/** Texte V2. Varianten stehen in TEXTE.md, umgesetzt ist jeweils Variante 1. Enthält keine Preise (die liegen in konfigurator.config.ts). */
export const eur = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 0 });

export const V2 = {
  hero: {
    headline: (preis: number) => `Professioneller Videoschnitt ab ${eur(preis)} € im Monat`,
    probeBtn: "Gratis Probevideo",
    priceBtn: "Preis berechnen",
  },
  result: {
    heading: "Dein Richtwert pro Monat",
    sentence: "Unverbindlich. Du bekommst zuerst ein kostenloses Probevideo.",
    probeBtn: "Kostenloses Probevideo anfordern",
    disclaimer: "Richtwert. Den genauen Preis legen wir gemeinsam fest.",
    intro: "Richtwert pro Monat, netto.",
  },
  agency: {
    text: "Du bist Agentur und suchst feste Kapazität? Sprich kurz mit mir.",
    cal: "15 Min Gespräch buchen",
    whatsapp: "Per WhatsApp schreiben",
    or: "Oder weiter mit dem Konfigurator",
  },
};
export const waHref = (base: string, text: string) => `${base}?text=${encodeURIComponent(text)}`;
