"use client";
import type { ReactNode } from "react";
import { evt } from "@/lib/track";

type D = Record<string, string | number | boolean | null>;

/** Link, der beim Klick ein benanntes Ereignis meldet (vorhandener Messmechanismus). */
export default function TrackLink({ href, name, data, className, newTab, children }: { href: string; name: string; data?: D; className?: string; newTab?: boolean; children: ReactNode }) {
  return (
    <a href={href} className={className} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => evt(name, data)}>
      {children}
    </a>
  );
}
