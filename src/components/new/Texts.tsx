"use client";
import { createContext, useContext } from "react";
import { N, type NType } from "@/lib/new-texts";

/** Gibt den Komponenten der neuen Seite die Texte mit den Änderungen aus dem Admin. Ohne Anbieter gelten die Standardtexte. */
const Ctx = createContext<NType>(N);
export const TextsProvider = ({ value, children }: { value: NType; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useN = () => useContext(Ctx);
