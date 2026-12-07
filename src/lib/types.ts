/**
 * Datenmodell des Konfigurators.
 *
 * Alles, was Geld betrifft (cost = Einkauf, marginPct = Marge), bleibt auf dem Server.
 * Die Funktion publicConfig() in sanitize.ts entfernt diese Felder, bevor etwas an den Browser geht.
 */

import type { SiteConfig } from "./site";

/** Eine Stufe bei Aufwand oder Zusatzleistung. */
export type Level = {
  id: string;
  label: string;
  /** Beispiel in einem Satz, in einfachen Worten. */
  example: string;
  /** Einkaufskosten. Kurzvideo: pro Video. Langvideo: pro 5 Minuten fertiger Länge. Zusatz: pro Video. */
  cost: number;
  /** Optional: eigene Marge. Ohne Wert gilt die Margentabelle. */
  marginPct?: number;
  enabled: boolean;
};

export type MarginRow = { from: number; to: number | null; marginPct: number };

export type Option = { id: string; label: string; info: string; enabled: boolean };

export type StepId =
  | "kinds"
  | "quantity"
  | "effort"
  | "addons"
  | "publishing"
  | "consulting"
  | "onboarding"
  | "delivery"
  | "summary";

export type StepCfg = { id: StepId; enabled: boolean; title: string; intro: string };

export type SwitchAddon = {
  enabled: boolean;
  label: string;
  info: string;
  cost: number;
  marginPct?: number;
};

export type LeveledAddon = {
  enabled: boolean;
  label: string;
  info: string;
  levels: Level[];
};

export type QuantityRange = {
  min: number;
  max: number;
  step: number;
  default: number;
  presets: number[];
};

export type Config = {
  steps: StepCfg[];
  kinds: { short: Option; long: Option };
  videoTypes: Option[];
  quantity: {
    short: QuantityRange;
    long: QuantityRange;
    longMinutes: QuantityRange;
    shortInfo: string;
    longInfo: string;
  };
  shortEffort: Level[];
  longEffort: Level[];
  addons: {
    subtitles: LeveledAddon;
    animation: LeveledAddon;
    thumbnails: {
      enabled: boolean;
      label: string;
      info: string;
      costPerPiece: number;
      marginPct?: number;
      maxPerVideo: number;
    };
    colorGrading: SwitchAddon;
    soundDesign: SwitchAddon;
  };
  publishing: {
    enabled: boolean;
    label: string;
    info: string;
    mode: "perVideo" | "flat";
    cost: number;
    marginPct?: number;
    platforms: Option[];
  };
  consulting: {
    enabled: boolean;
    label: string;
    info: string;
    mode: "once" | "monthly";
    cost: number;
    marginPct?: number;
  };
  onboarding: {
    standardLabel: string;
    standardInfo: string;
    /** Verkaufspreis der Einrichtungspauschale (fix, einmalig). */
    setupFee: number;
    /** Verkaufspreis des erweiterten Onboardings (fix, einmalig). */
    extendedFee: number;
    extended: SwitchAddon;
  };
  delivery: {
    standardLabel: string;
    standardInfo: string;
    express: SwitchAddon;
  };
  settings: {
    minMonthly: { enabled: boolean; value: number };
    startDiscount: { enabled: boolean; marginReductionPts: number; minMarginPct: number };
    volumeTiers: { enabled: boolean; tiers: { fromVideos: number; discountPct: number }[] };
    rounding: "euro" | "half";
    minTerm: { enabled: boolean; months: number };
    videoCall: { enabled: boolean; thresholdEur: number; link: string };
  };
  marginTable: MarginRow[];
  /** Inhalte der Webseite (kein Preis). */
  site: SiteConfig;
  /** Alle weiteren Beschriftungen der Oberfläche. Im Admin unter Beschriftungen änderbar. */
  ui: Record<string, string>;
  texts: {
    disclaimer: string;
    belowMin: string;
    nothingSelected: string;
    summaryIntro: string;
    thanksTitle: string;
    thanksText: string;
    consent: string;
    customTitle: string;
    customText: string;
  };
};

/** Auswahl des Kunden. Wird auf dem Server immer neu geprüft und begrenzt. */
export type Selection = {
  kinds: { short: boolean; long: boolean };
  types: string[];
  qtyShort: number;
  qtyLong: number;
  longMinutes: number;
  effortShort: string;
  effortLong: string;
  subtitles: string;
  animation: string;
  /** Langvideos: Anzahl Thumbnails pro Video (0 bis maxPerVideo). */
  thumbnails: number;
  /** Kurzvideos: ein Vorschaubild pro Video, ja oder nein. */
  thumbShort: boolean;
  colorGrading: boolean;
  soundDesign: boolean;
  publishing: boolean;
  platforms: string[];
  consulting: boolean;
  onboardingExtended: boolean;
  express: boolean;
};

/** Interne Zeile mit Einkauf, Marge und Gewinn. Nur Admin. */
export type InternalLine = {
  key: string;
  label: string;
  detail?: string;
  once: boolean;
  cost: number;
  marginPct: number;
  /** Verkauf, gerundet, so wie der Kunde ihn sieht. */
  sell: number;
  /** Verkauf im ersten Monat (Startrabatt). */
  sellFirstMonth: number;
};

export type InternalQuote = {
  empty: boolean;
  videos: number;
  lines: InternalLine[];
  monthlySell: number;
  monthlySellFirstMonth: number;
  monthlyCost: number;
  monthlyProfit: number;
  onceSell: number;
  onceCost: number;
  belowMin: boolean;
  minMonthly: number | null;
  volumeDiscountPct: number;
};

/** Das bekommt der Besucher. Keine Einkaufswerte, keine Margen. */
export type PublicQuote = {
  /** Abrechnungsart. Bei "bedarf" ist monthly eine Beispielrechnung für die geschätzte Menge. */
  billing?: "monat" | "bedarf";
  /** Mit Kurz und Lang: Preis je Kurz- und je Langvideo (ohne Monatspauschalen). */
  perShort?: number | null;
  perLong?: number | null;
  empty: boolean;
  belowMin: boolean;
  /** Text für den freundlichen Hinweis, wenn kein Preis angezeigt wird. */
  hint: string | null;
  monthly: number | null;
  perVideo: number | null;
  videos: number;
  firstMonth: { monthly: number; saving: number } | null;
  lines: { key: string; label: string; detail?: string; amount: number }[];
  once: { key: string; label: string; detail?: string; amount: number }[];
  onceTotal: number;
  minTermMonths: number | null;
  callLink: string | null;
  /** Mengenrabatt in Prozent (0 = keiner), wird dem Kunden gezeigt. */
  volumeDiscountPct?: number;
};
