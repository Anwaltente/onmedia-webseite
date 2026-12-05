/** Holt DATABASE_URL für Skripte, die gegen die echte (Produktions-)Datenbank laufen. */
export function loadProdEnv(): void {
  if (!process.env.DATABASE_URL) {
    try { process.loadEnvFile(".env.production.local"); } catch { /* Datei fehlt */ }
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL fehlt. Hole sie mit:\n  vercel env pull .env.production.local --environment=production");
    process.exit(1);
  }
}
