/** Ersetzt {name} in einem Text durch Werte. Unbekannte Platzhalter bleiben stehen. */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** Beschriftungen: Wert aus der Konfiguration, sonst der Schlüssel selbst (fällt dann sofort auf). */
export function makeT(ui: Record<string, string>) {
  return (key: string, vars?: Record<string, string | number>) => fill(ui[key] ?? key, vars);
}
