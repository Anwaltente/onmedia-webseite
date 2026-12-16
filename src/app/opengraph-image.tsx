import { ImageResponse } from "next/og";

export const alt = "ON-Media: Deine Social Media Videos. Fertig geschnitten.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vorschaubild für Links auf Instagram, WhatsApp, LinkedIn und Co. Dunkel, wie die Seite. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#1d1d1d", color: "#fff", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: "#ffb067", display: "flex" }} />
          ON-Media
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Deine Social Media Videos. Fertig geschnitten.</div>
          <div style={{ fontSize: 36, color: "#c9c9c9" }}>Du filmst, wir schneiden. Kostenloses Probevideo.</div>
        </div>
      </div>
    ),
    size,
  );
}
