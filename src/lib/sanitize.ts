import type { Config, Level, Option } from "./types";
import { fill } from "./text";

/**
 * Öffentliche Fassung der Konfiguration für den Browser.
 * Entfernt alle Einkaufswerte, Margen, Rabattregeln und die Margentabelle.
 * Was hier nicht ausdrücklich übernommen wird, gelangt nie zu den Besuchern.
 */

export type PublicLevel = { id: string; label: string; example: string };

export type PublicConfig = {
  steps: Config["steps"];
  kinds: Config["kinds"];
  videoTypes: Option[];
  quantity: Config["quantity"];
  shortEffort: PublicLevel[];
  longEffort: PublicLevel[];
  addons: {
    subtitles: { enabled: boolean; label: string; info: string; levels: PublicLevel[] };
    animation: { enabled: boolean; label: string; info: string; levels: PublicLevel[] };
    thumbnails: { enabled: boolean; label: string; info: string; maxPerVideo: number };
    colorGrading: { enabled: boolean; label: string; info: string };
    soundDesign: { enabled: boolean; label: string; info: string };
  };
  publishing: { enabled: boolean; label: string; info: string; platforms: Option[] };
  consulting: { enabled: boolean; label: string; info: string; mode: "once" | "monthly" };
  onboarding: { standardLabel: string; standardInfo: string; setupFee: number; extendedFee: number; extended: { enabled: boolean; label: string; info: string } };
  delivery: { standardLabel: string; standardInfo: string; express: { enabled: boolean; label: string; info: string } };
  texts: Config["texts"];
  ui: Record<string, string>;
  trial: { enabled: boolean; label: string; terms: string };
};

const lvl = (levels: Level[]): PublicLevel[] => levels.filter((l) => l.enabled).map((l) => ({ id: l.id, label: l.label, example: l.example }));
const opt = (o: Option[]): Option[] => o.filter((x) => x.enabled).map((x) => ({ ...x }));

export function publicConfig(c: Config): PublicConfig {
  const tv = { ...c.site.terms, minMonthly: c.settings.minMonthly.value, minTermMonths: c.settings.minTerm.months };
  const a = c.addons;
  return {
    steps: c.steps.filter((s) => s.enabled).map((s) => ({ ...s })),
    kinds: { short: { ...c.kinds.short }, long: { ...c.kinds.long } },
    videoTypes: opt(c.videoTypes),
    quantity: JSON.parse(JSON.stringify(c.quantity)),
    shortEffort: lvl(c.shortEffort),
    longEffort: lvl(c.longEffort),
    addons: {
      subtitles: { enabled: a.subtitles.enabled, label: a.subtitles.label, info: a.subtitles.info, levels: lvl(a.subtitles.levels) },
      animation: { enabled: a.animation.enabled, label: a.animation.label, info: a.animation.info, levels: lvl(a.animation.levels) },
      thumbnails: { enabled: a.thumbnails.enabled, label: a.thumbnails.label, info: a.thumbnails.info, maxPerVideo: a.thumbnails.maxPerVideo },
      colorGrading: { enabled: a.colorGrading.enabled, label: a.colorGrading.label, info: a.colorGrading.info },
      soundDesign: { enabled: a.soundDesign.enabled, label: a.soundDesign.label, info: a.soundDesign.info },
    },
    publishing: { enabled: c.publishing.enabled, label: c.publishing.label, info: c.publishing.info, platforms: opt(c.publishing.platforms) },
    consulting: { enabled: c.consulting.enabled, label: c.consulting.label, info: c.consulting.info, mode: c.consulting.mode },
    onboarding: {
      standardLabel: c.onboarding.standardLabel,
      standardInfo: c.onboarding.standardInfo,
      setupFee: c.onboarding.setupFee,
      extendedFee: c.onboarding.extendedFee,
      extended: { enabled: c.onboarding.extended.enabled, label: c.onboarding.extended.label, info: c.onboarding.extended.info },
    },
    delivery: {
      standardLabel: c.delivery.standardLabel,
      standardInfo: fill(c.delivery.standardInfo, tv),
      express: { enabled: c.delivery.express.enabled, label: fill(c.delivery.express.label, tv), info: fill(c.delivery.express.info, tv) },
    },
    texts: { ...c.texts },
    ui: { ...c.ui },
    trial: { enabled: c.site.promos.trial.enabled, label: c.site.promos.trial.label, terms: c.site.promos.trial.terms },
  };
}
