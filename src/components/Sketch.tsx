"use client";
import type { PublicConfig } from "@/lib/sanitize";
import type { Selection } from "@/lib/types";
import type { makeT } from "@/lib/text";

/**
 * Live-Vorschau: eine bewusst einfache Skizze eines Videos. Kein echtes Video.
 *
 * Leitidee: Jede Einstellung hat genau EIN klar erkennbares Zeichen, und darunter steht in Worten,
 * was gerade aktiv ist. Wer etwas ändert, sieht das Zeichen und die passende Zeile aufpoppen.
 *
 *  Format        Hochkant oder Querformat (oder beides)
 *  Aufwand       Anzahl der Schnitte in der Zeitleiste (3 bis 12), ruhig und unbewegt
 *  Untertitel    Balken unten im Bild: eine Zeile, zwei Zeilen mit Hervorhebung, groß mit Hintergrund
 *  Animation     eine, zwei oder drei Formen im Bild
 *  Color Grading Das ganze Bild wechselt von grau zu warmer Farbe
 *  Vorschaubild  kleine Bildkarten unter der Zeitleiste
 *  Sounddesign   Tonwellen unter der Zeitleiste
 */

const idxOf = (levels: { id: string }[], id: string) => Math.max(0, levels.findIndex((l) => l.id === id));
const ratio = (levels: { id: string }[], id: string) => (levels.length > 1 ? idxOf(levels, id) / (levels.length - 1) : 0);
const labelOf = (levels: { id: string; label: string }[], id: string) => levels.find((l) => l.id === id)?.label ?? "";

function Frame({ kind, sel, cfg }: { kind: "portrait" | "landscape"; sel: Selection; cfg: PublicConfig }) {
  const subIdx = Math.min(idxOf(cfg.addons.subtitles.levels, sel.subtitles), 3);
  const aniIdx = Math.min(idxOf(cfg.addons.animation.levels, sel.animation), 3);
  const subsOn = cfg.addons.subtitles.enabled && sel.subtitles !== "none" && subIdx > 0;
  const aniOn = cfg.addons.animation.enabled && sel.animation !== "none" && aniIdx > 0;

  return (
    <div className={`frame ${kind}`} data-graded={sel.colorGrading}>
      <div className="scene" />
      <div className="scene-graded" />
      <div className="person" />
      {aniOn && Array.from({ length: aniIdx }, (_, i) => <span key={i} className={`shape s${i}`} />)}
      {subsOn && (
        <div className={`subs lv${subIdx}`} key={`subs-${subIdx}`}>
          <i />
          {subIdx >= 2 && <i />}
        </div>
      )}
    </div>
  );
}

export default function Sketch({ sel, cfg, t }: { sel: Selection; cfg: PublicConfig; t: ReturnType<typeof makeT> }) {
  const short = sel.kinds.short;
  const long = sel.kinds.long;
  const none = !short && !long;
  const a = cfg.addons;

  // Aufwand: Mittelwert der gewählten Formate, 0 bis 1, wird zur Anzahl der Schnitte
  const rs = short ? ratio(cfg.shortEffort, sel.effortShort) : null;
  const rl = long ? ratio(cfg.longEffort, sel.effortLong) : null;
  const vals = [rs, rl].filter((v): v is number => v !== null);
  const richness = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 0;
  const clips = Math.round(3 + richness * 9);

  // Legende: nur, was gerade aktiv ist, in Worten
  const legend: { key: string; text: string }[] = [];
  if (short) legend.push({ key: `es-${sel.effortShort}`, text: `${long ? t("legendShort") : t("legendEffort")}: ${labelOf(cfg.shortEffort, sel.effortShort)}` });
  if (long) legend.push({ key: `el-${sel.effortLong}`, text: `${short ? t("legendLong") : t("legendEffort")}: ${labelOf(cfg.longEffort, sel.effortLong)}` });
  if (a.subtitles.enabled && sel.subtitles !== "none") legend.push({ key: `sub-${sel.subtitles}`, text: `${a.subtitles.label}: ${labelOf(a.subtitles.levels, sel.subtitles)}` });
  if (a.animation.enabled && sel.animation !== "none") legend.push({ key: `ani-${sel.animation}`, text: `${a.animation.label}: ${labelOf(a.animation.levels, sel.animation)}` });
  if (a.thumbnails.enabled && short && sel.thumbShort) legend.push({ key: "th-short", text: t("thumbShortLabel") });
  if (a.thumbnails.enabled && long && sel.thumbnails > 0) legend.push({ key: `th-${sel.thumbnails}`, text: `${t("legendThumbs")}: ${sel.thumbnails}` });
  if (a.colorGrading.enabled && sel.colorGrading) legend.push({ key: "cg", text: a.colorGrading.label });
  if (a.soundDesign.enabled && sel.soundDesign) legend.push({ key: "sd", text: a.soundDesign.label });
  if (cfg.publishing.enabled && sel.publishing) legend.push({ key: `pub-${sel.platforms.length}`, text: sel.platforms.length ? `${t("legendUpload")}: ${sel.platforms.length} ${sel.platforms.length === 1 ? t("legendChannel") : t("legendChannels")}` : t("legendUpload") });

  return (
    <div className="sketch-card" aria-hidden="true">
      <div className="sketch">
        <div className={`frames ${short && long ? "both" : ""} ${none ? "empty" : ""}`}>
          {(short || none) && <Frame key="p" kind="portrait" sel={sel} cfg={cfg} />}
          {long && <Frame key="l" kind="landscape" sel={sel} cfg={cfg} />}
        </div>

        <div className="track-wrap">
          <div className="track" data-count={clips}>
            {Array.from({ length: clips }, (_, i) => <span key={i} className="c" />)}
          </div>
          <span className="track-label">{t("legendCuts", { count: clips })}</span>
        </div>

        {a.soundDesign.enabled && sel.soundDesign && (
          <div className="wave">
            {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 6) * 0.15}s` }} />)}
          </div>
        )}

        {a.thumbnails.enabled && ((long && sel.thumbnails > 0) || (short && sel.thumbShort)) && (
          <div className="thumbs">
            {Array.from({ length: Math.max(long ? sel.thumbnails : 0, short && sel.thumbShort ? 1 : 0) }, (_, i) => <span key={i} className="thumb" />)}
          </div>
        )}

        <ul className="legend">
          {legend.map((l) => <li key={l.key}>{l.text}</li>)}
        </ul>
      </div>
    </div>
  );
}
