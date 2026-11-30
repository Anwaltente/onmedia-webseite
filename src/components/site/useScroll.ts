"use client";
import { useEffect, useState } from "react";

/** Scroll Fortschritt der Seite von 0 bis 1 (ein Frame pro Aktualisierung). */
export function useScrollProgress(): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      setP(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return p;
}

export const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 25 Bilder pro Sekunde, wie im Schnittprogramm. */
export function timecode(seconds: number): string {
  const f = Math.floor((seconds % 1) * 25), s = Math.floor(seconds) % 60, m = Math.floor(seconds / 60) % 60, h = Math.floor(seconds / 3600);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${z(h)}:${z(m)}:${z(s)}:${z(f)}`;
}
