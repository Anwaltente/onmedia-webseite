/**
 * Konfigurator V2: ALLE Preise und Aufwandswerte stehen nur hier.
 * Die Preiswerte sind ein Schnappschuss der Live-Konfiguration vom 05.12.2026 (nicht des Seeds). Änderungen im Admin wirken auf V1, nicht auf V2.
 * Preis je Posten = Einkauf / (1 - Marge), siehe pricing-v2.ts. Neue Optionen ohne Bestandspreis: Minuten mal satzProMinute.
 */

export type Lvl = "simple" | "medium" | "complex";
export type Group = "cut" | "text" | "sound" | "image" | "delivery";

/** Option im Baukasten. cost + marginPct = Bestandspreis (Marge leer: aus der Margentabelle). fixed = neuer Verkaufspreis je Video. */
export type OptionDef = {
  id: string;
  group: Group;
  label: string;
  info: string;
  /** Minuten je Kurzvideo (effortMinutes). */
  minutes: number;
  cost?: number;
  marginPct?: number;
  fixed?: number;
  /** Im Admin ausgeblendet = nicht im Konfigurator. */
  enabled?: boolean;
  /** Auswahl 1 bis n je Langvideo (zum Beispiel Thumbnails). Kurzvideos haben immer eines. */
  longCount?: number;
  /** Gehört zu den Optionen, die der Schalter AUFWAND_BAUKASTEN=aus weiter zeigt (Bestand). */
  legacy?: boolean;
  /** Wirkt pro Video (true) oder einmal pro Monat. */
  perVideo: boolean;
  /** Nur eine von mehreren Optionen derselben Exklusiv-Gruppe. */
  exclusive?: string;
  /** Service-Posten: Beratung (monatlich) und erweitertes Onboarding (einmalig). */
  service?: "consulting" | "onboarding";
};

const SATZ_QUELLEN = [
  // [Verkaufspreis je Video aus dem Bestand, zugewiesene Minuten]
  [2 / 0.7, 4], [8 / 0.7, 8], [7 / 0.7, 10], [3 / 0.7, 3], [5 / 0.8, 5], [5 / 0.8, 5], [5 / 0.8, 10], [10 / 0.8, 2],
] as const;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Satz = Median aus (Bestandspreis je Video / Minuten), auf ganze Euro gerundet. Ergibt 1 Euro je Minute. */
export const SATZ_PRO_MINUTE = Math.round(median(SATZ_QUELLEN.map(([p, m]) => p / m)));
const fx = (minutes: number) => minutes * SATZ_PRO_MINUTE;

export const KONFIGURATOR = {
  flags: {
    /** Minuten-Baukasten statt "einfach, mittel, aufwendig". Aus: feste Stufe einfach, nur Bestandsoptionen. */
    AUFWAND_BAUKASTEN: process.env.AUFWAND_BAUKASTEN !== "false",
    /** Agentur-Kasten ab agenturVolumenAb Videos pro Monat. */
    AGENTUR_VOLUMEN_TRIGGER: process.env.AGENTUR_VOLUMEN_TRIGGER !== "false",
  },
  agenturVolumenAb: 20,

  defaults: { qtyShort: 7, qtyLong: 1, longMinutes: 10, art: "short" as const, material: "take", look: "clean" },
  quantity: { short: { min: 0, max: 100, presets: [7, 10, 30] }, long: { min: 0, max: 30, presets: [1, 2, 5] }, longMinutes: { min: 5, max: 120, step: 5, presets: [10, 20, 50] } },

  // Aufwand: Minuten je Kurzvideo. Der Kunde sieht nie Minuten oder Stufen.
  effortMinutes: { base: 10 },
  levelThresholds: { simpleMax: 26, mediumMax: 48 },
  /** Langvideo-Faktor: Preis Langvideo 10 Minuten einfach (60) geteilt durch Preis Kurzvideo einfach (14). */
  langFaktor: 60 / 14,
  satzProMinute: SATZ_PRO_MINUTE,

  // Basispreis je Stufe: Einkauf je Video (Kurz) bzw. je 5 Minuten (Lang) und Marge, wie live.
  base: {
    short: { simple: { cost: 10, marginPct: 28.6 }, medium: { cost: 25 }, complex: { cost: 40 } } as Record<Lvl, { cost: number; marginPct?: number }>,
    long: { simple: { cost: 15 }, medium: { cost: 23 }, complex: { cost: 36 } } as Record<Lvl, { cost: number; marginPct?: number }>,
  },
  marginTable: [{ from: 0, to: 15, marginPct: 30 }, { from: 15, to: 30, marginPct: 40 }, { from: 30, to: null as number | null, marginPct: 50 }],
  minMonthly: 98,
  setupFee: 150,
  onboardingExtendedFee: 100,
  rounding: "euro" as "euro" | "half",
  volumeTiers: [{ fromVideos: 30, discountPct: 5 }, { fromVideos: 60, discountPct: 10 }, { fromVideos: 100, discountPct: 15 }],
  startDiscount: { marginReductionPts: 10, minMarginPct: 20 },
  consulting: { cost: 50, marginPct: 30 },
  express: { cost: 20, marginPct: 40 },
  publishing: { cost: 10, marginPct: 20, minutesPerPlatform: 2 },

  /** Rohmaterial: nur Minuten, kein eigener Preis (wirkt über die berechnete Stufe). */
  material: [
    { id: "take", label: "Ein Take", info: "Eine Aufnahme, zum Beispiel jemand spricht in die Kamera.", minutes: 0, enabled: true },
    { id: "clips", label: "Mehrere Clips und B-Roll", info: "Mehrere Aufnahmen und Zwischenbilder, die zusammengesetzt werden.", minutes: 8, enabled: true },
    { id: "interview", label: "Interview oder Podcast", info: "Gespräch mit mehreren Stimmen oder Kameras.", minutes: 12, enabled: true },
    { id: "screen", label: "Screenrecording", info: "Aufnahme vom Bildschirm.", minutes: 4, enabled: false },
  ],

  options: [
    { id: "dyn_cut", group: "cut", label: "Dynamischer Schnitt", info: "Jump Cuts und Zooms.", minutes: 6, fixed: fx(6), perVideo: true },
    { id: "story_cut", group: "cut", label: "Premium Erzählschnitt", info: "Tempo, Übergänge und Story.", minutes: 15, fixed: fx(15), perVideo: true },
    { id: "crop", group: "cut", label: "Hochformat und Querformat Zuschnitt", info: "Dasselbe Video in beiden Formaten.", minutes: 5, fixed: fx(5), perVideo: true },
    { id: "sub_std", group: "text", label: "Untertitel Standard", info: "Sauberer Text in ruhiger Schrift.", minutes: 4, cost: 2, perVideo: true, legacy: true, exclusive: "sub" },
    { id: "sub_anim", group: "text", label: "Untertitel Wort für Wort animiert", info: "Passend zu deiner Marke.", minutes: 8, cost: 8, perVideo: true, legacy: true, exclusive: "sub" },
    { id: "title_anim", group: "text", label: "Titel und Grafik Animation", info: "Bewegte Titel und Grafiken.", minutes: 10, cost: 7, perVideo: true, legacy: true },
    { id: "name_tag", group: "text", label: "Namenseinblendung", info: "Name und Funktion im Bild.", minutes: 3, cost: 3, perVideo: true, legacy: true },
    { id: "logo", group: "text", label: "Logo Intro oder Outro", info: "Dein Logo am Anfang oder Ende.", minutes: 4, fixed: fx(4), perVideo: true },
    { id: "tone_clean", group: "sound", label: "Ton bereinigen", info: "Rauschen und Lautstärke ausgleichen.", minutes: 3, fixed: fx(3), perVideo: true },
    { id: "music", group: "sound", label: "Musik auswählen", info: "Passende Musik für dein Video.", minutes: 3, fixed: fx(3), perVideo: true },
    { id: "sounddesign", group: "sound", label: "Sounddesign", info: "Musik, Effekte und sauberer Ton.", minutes: 10, cost: 5, marginPct: 20, perVideo: true, legacy: true },
    { id: "voiceover", group: "sound", label: "Voiceover schneiden", info: "Gesprochenen Text sauber einpassen.", minutes: 5, fixed: fx(5), perVideo: true },
    { id: "color", group: "image", label: "Farbkorrektur", info: "Einheitliche Farbstimmung.", minutes: 5, cost: 5, marginPct: 20, perVideo: true, legacy: true },
    { id: "look", group: "image", label: "Farblook", info: "Ein eigener Look für alle Videos.", minutes: 8, fixed: fx(8), perVideo: true },
    { id: "thumb", group: "image", label: "Thumbnail", info: "Das Bild, bevor jemand dein Video antippt. Bei Langvideos wählst du 1, 2 oder 3 pro Video.", minutes: 5, cost: 5, marginPct: 20, perVideo: true, legacy: true, longCount: 3 },
    { id: "publish", group: "delivery", label: "Veröffentlichung", info: "Wir laden hoch, Titel und Text inklusive.", minutes: 0, cost: 10, marginPct: 20, perVideo: true, legacy: true },
    { id: "express", group: "delivery", label: "Express", info: "Schnellere Lieferung.", minutes: 0, cost: 20, marginPct: 40, perVideo: true, legacy: true },
    { id: "consulting", group: "delivery", label: "Beratung mit KI", info: "Fahrplan, was du wann posten solltest. Monatlich.", minutes: 0, cost: 50, marginPct: 30, perVideo: false, legacy: true, service: "consulting" },
    { id: "onboarding", group: "delivery", label: "Erweitertes Onboarding", info: "Anleitungen als PDF, einmalig.", minutes: 0, perVideo: false, legacy: true, service: "onboarding" },
  ] as OptionDef[],

  platforms: [
    { id: "instagram", label: "Instagram" }, { id: "tiktok", label: "TikTok" }, { id: "youtube", label: "YouTube" },
    { id: "linkedin", label: "LinkedIn" }, { id: "facebook", label: "Facebook" },
  ],
  groups: [
    { id: "cut", label: "Schnitt" }, { id: "text", label: "Text und Grafik" }, { id: "sound", label: "Ton" }, { id: "image", label: "Bild" }, { id: "delivery", label: "Lieferung und Service" },
  ] as { id: Group; label: string }[],

  /** Looks als Presets. Ändert der Kunde danach einen Schalter, heißt der Look "Eigener Mix". */
  looks: [
    { id: "clean", label: "Clean", info: "Sauber geschnitten, nichts extra.", options: [] as string[] },
    { id: "social", label: "Social", info: "Untertitel Wort für Wort, sauberer Ton, Musik.", options: ["sub_anim", "tone_clean", "music"] },
    { id: "premium", label: "Premium", info: "Social plus Titel und Grafik, Sounddesign und Farbkorrektur.", options: ["sub_anim", "tone_clean", "music", "title_anim", "sounddesign", "color"] },
  ],
  nutzung: [
    { id: "social", label: "Social Media" }, { id: "intern", label: "Interne Firmenvideos" }, { id: "training", label: "Schulungsvideos" }, { id: "whitelabel", label: "White Label" },
  ],

  probe: {
    maxSekunden: 60,
    einProPersonOderFirma: true,
    mindestKonfiguration: null as null,
    PROBE_LIEFERFRIST_TEXT: "innerhalb von 3 Werktagen nach Eingang deines Materials",
  },
  links: {
    cal: "https://cal.com/on-media/15min",
    whatsapp: "https://wa.me/4915205490550",
    whatsappText: "Hallo, ich komme von onmedia-edit.de und interessiere mich für White Label Schnitt.",
    whatsappProbeText: "Hallo, ich komme von onmedia-edit.de und möchte Material für mein Probevideo schicken.",
  },
};

export type KCfg = typeof KONFIGURATOR;
