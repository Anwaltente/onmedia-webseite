"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { newId, send, setPid } from "@/lib/track";

const SKIP = /^\/(admin|cutter|kunde|zugang)(\/|$)/;

/** Misst Aufrufe, aktive Verweildauer, Scrolltiefe, Klicks auf Links und Buttons und gesehene Abschnitte. Ohne Cookies. */
export default function Tracker() {
  const path = usePathname();
  useEffect(() => {
    if (SKIP.test(path) || navigator.doNotTrack === "1") return;
    const pid = newId();
    setPid(pid);
    let active = 0;
    let scroll = 0;
    send({ t: "pv", pid, path, ref: document.referrer, q: location.search, w: window.innerWidth });

    const tick = setInterval(() => { if (!document.hidden) active++; }, 1000);
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (h > 0) scroll = Math.max(scroll, Math.min(100, Math.round(((window.scrollY) / h) * 100)));
    };
    const leave = () => send({ t: "leave", pid, dur: active, scroll });
    const onVis = () => { if (document.hidden) leave(); };
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("a,button") as HTMLElement | null;
      if (!el) return;
      const href = el.getAttribute("href") ?? "";
      const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
      if (!text && !href) return;
      send({ t: "ev", pid, k: "click", path, label: href ? `${text || "Link"} → ${href.replace(/^https?:\/\/[^/]+/, "").slice(0, 40)}` : text });
    };
    const seen = new Set<string>();
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      const id = en.target.id;
      // Gesehen: 40 % des Abschnitts oder 40 % der Bildschirmhöhe (hohe Abschnitte erreichen nie 40 % ihrer Fläche).
      const big = en.intersectionRect.height >= window.innerHeight * 0.4;
      if (en.isIntersecting && id && !seen.has(id) && (en.intersectionRatio >= 0.4 || big)) { seen.add(id); send({ t: "ev", pid, k: "sec", path, label: id }); }
    }), { threshold: [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1] });
    document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", leave);
    document.addEventListener("click", onClick, true);
    return () => {
      clearInterval(tick); io.disconnect(); leave();
      window.removeEventListener("scroll", onScroll); document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", leave); document.removeEventListener("click", onClick, true);
    };
  }, [path]);
  return null;
}
