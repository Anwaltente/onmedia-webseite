"use client";
import { useEffect, useRef, useState } from "react";

/** Blendet Inhalt einmal beim Sichtbarwerden ein. Ohne JS oder bei reduzierter Bewegung ist alles sofort da. */
export default function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return setOn(true);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.1 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className="reveal" data-on={on} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}
