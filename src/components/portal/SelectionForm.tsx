"use client";
import { useMemo } from "react";
import type { PublicConfig } from "@/lib/sanitize";
import type { Selection } from "@/lib/types";
import { makeT } from "@/lib/text";
import { StepBody } from "@/components/Configurator";

const STEPS = ["kinds", "quantity", "effort", "addons", "publishing", "delivery"] as const;

/** Paket auswählen: dieselben Reglerschritte wie im Konfigurator, untereinander. Für Kundenbereich und Admin. */
export default function SelectionForm({ cfg, sel, setSel }: { cfg: PublicConfig; sel: Selection; setSel: (s: Selection) => void }) {
  const t = useMemo(() => makeT(cfg.ui), [cfg.ui]);
  const patch = (p: Partial<Selection>) => setSel({ ...sel, ...p });
  const hasKind = sel.kinds.short || sel.kinds.long;
  const a = cfg.addons;
  const steps = cfg.steps.filter((s) => {
    if (!(STEPS as readonly string[]).includes(s.id)) return false;
    if (s.id === "quantity" || s.id === "effort") return hasKind;
    if (s.id === "addons") return a.subtitles.enabled || a.animation.enabled || a.thumbnails.enabled || a.colorGrading.enabled || a.soundDesign.enabled;
    if (s.id === "publishing") return cfg.publishing.enabled;
    if (s.id === "delivery") return cfg.delivery.express.enabled;
    return true;
  });
  return (
    <>
      {steps.map((s) => (
        <section key={s.id} className="pt-step">
          <h3>{s.title}</h3>
          <StepBody id={s.id} cfg={cfg} sel={sel} patch={patch} quote={null} preview={false} t={t} toKinds={() => undefined} />
        </section>
      ))}
    </>
  );
}
