/** Texte V2. Varianten stehen in TEXTE.md, umgesetzt ist jeweils Variante 1. Enthält keine Preise (die liegen in konfigurator.config.ts). */
export const eur = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 0 });

export const V2 = {
  hero: {
    headline: (perVideo: number) => `Professioneller Videoschnitt ab ${eur(perVideo)} € pro Video.`,
    monthly: (preis: number) => `Oder ab ${eur(preis)} € im Monat.`,
    sub: "Du lieferst das Material, wir liefern fertige Videos. Ohne eigenen Cutter, mit Preis vorab und fester Lieferzeit. Für Creator und Agenturen mit regelmäßigem Content.",
    probeBtnLong: "Kostenloses Probevideo anfordern",
    probeBtn: "Gratis Probevideo",
    priceBtn: "Preis berechnen",
    noRisk: "Unverbindlich. Veröffentlicht wird erst nach Zusammenarbeit.",
    chips: ["Preis vorab bestätigt", "Entwurf nach 48 h", "Eine Korrektur inklusive"],
    mini: ["Material schicken", "Entwurf in 48 h", "Fertig nach 3 Werktagen"],
    footnote: (preis: number) => `Einstieg ab ${eur(preis)} € im Monat. Der Konfigurator zeigt einen Richtwert.`,
  },
  /** Loop im Hero: src leer = Platzhalter (Standbild mit Play). Echtes Video hier eintragen, stumm, 5 bis 8 Sekunden, Vorher links, Nachher rechts. */
  heroLoop: { src: "", poster: "/referenzen/driftbrothers.webp", posterSmall: "/referenzen/driftbrothers-480.webp", before: "Rohmaterial", after: "Fertig geschnitten", caption: ["Material schicken.", "Video", "bekommen."] as const },
  proof: {
    line: "Über 200.000 Follower und 1 Million Aufrufe jeden Monat",
    client: "Red Bull Driftbrothers",
    /** Logos: src leer = dezente Schrift als Platzhalter, bis die Logodateien da sind. */
    logos: [{ name: "Driftbrothers", src: "" }, { name: "MaximumShine", src: "" }, { name: "MrTogi", src: "" }, { name: "Angeln mit Stil", src: "" }],
  },
  flow: {
    title: "Ablauf",
    lead: "In drei Schritten vom Rohmaterial zum fertigen Video.",
    steps: [
      { title: "Material schicken", time: "Tag 0", text: "Du lädst dein Rohmaterial hoch oder schickst einen Link und schreibst kurz, was du dir wünschst.", points: ["Upload oder Link, wie es für dich passt", "Kurze Notiz zu Stil, Untertiteln und Musik", "Du musst nichts vorbereiten oder sortieren"] },
      { title: "Entwurf in 48 h", time: "nach 48 Stunden", text: "Wir schneiden, setzen Untertitel und bereinigen den Ton. Du bekommst den ersten Entwurf und siehst, wie dein Video wirkt.", points: ["Schnitt, Untertitel und Ton aus einer Hand", "Entwurf zur Ansicht und für dein Feedback", "Du siehst früh, ob die Richtung stimmt"] },
      { title: "Fertig nach 3 Werktagen", time: "nach 3 Werktagen", text: "Du sammelst deine Änderungswünsche und schickst sie gebündelt. Eine Korrektur ist inklusive, danach liefern wir das fertige Video.", points: ["Eine Korrekturschleife je Video inklusive", "Lieferung fertig zum Veröffentlichen", "Auf Wunsch laden wir auch hoch"] },
    ],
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
