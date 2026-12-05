# ON-Media Webseite mit Konfigurator und Admin

Eine Next.js Seite für ON-Media: Startseite, Konfigurator (`/konfigurator`), individuelle Anfrage (`/individuelle-anfrage`), Impressum, Datenschutz und ein gemeinsamer Admin (`/admin`). Gedacht für Vercel.

**Pflege ohne Code:** Im Admin gibt es den Reiter *Webseite* (Texte, Reihenfolge, Referenzen, Kundenstimmen, Kennzahlen, FAQ, Lieferzeiten, Aktionen, Kontakt, Rechtstexte, SEO, Medien) und *Konfigurator* (Preise). Alles läuft über Entwurf, Vorschau, Veröffentlichen und Versionen. Lieferzeiten stehen nur im Reiter *Lieferzeiten* und erscheinen überall automatisch. Kundenstimmen erscheinen erst mit Freigabe Vermerk und Haken.

Bild Upload braucht Vercel Blob (Marketplace, setzt `BLOB_READ_WRITE_TOKEN`). Ohne Blob gehen Bild Links.

## Auf einem anderen Rechner weiterarbeiten

Alles liegt in GitHub, nichts hängt an einem bestimmten Rechner. Ein neuer Rechner braucht Git, Node 22 oder neuer, und für Live-Daten das Vercel-Konto.

```bash
git clone https://github.com/Anwaltente/onmedia-webseite.git
cd onmedia-webseite
npm ci
cp .env.example .env.local     # ohne DATABASE_URL: lokal läuft alles mit einer Datei (.data/)
npm run dev
```

Für Berichte und Live-Änderungen (nur diese Skripte greifen auf die echte Datenbank zu, `npm run dev` nie):

```bash
npm i -g vercel && vercel login && vercel link
vercel env pull .env.production.local --environment=production
npm run report                                    # PDF der letzten 24 Stunden in Berichte/
npm run live-config -- get settings.minMonthly    # Live-Wert lesen
npm run live-config -- set settings.minMonthly.value 98 --apply
```

* Änderungswünsche gibst du Claude Code in diesem Ordner. `CLAUDE.md` erklärt ihm Stil, Ablauf und Stand. Commit und Push reichen, Vercel veröffentlicht automatisch.
* Der Bericht braucht Google Chrome oder Chromium (anderer Pfad: `CHROME_PATH`).
* Wiederherstellen: Code mit `git revert`, Texte und Preise im Admin unter Versionen.

## Konfigurator

Der Besucher stellt zusammen, was er glaubt zu brauchen, sieht in jedem Schritt einen Richtwert und schickt am Ende eine Anfrage. Den genauen Preis legst du im Gespräch fest. Einkaufswerte und Margen verlassen nie den Server.

## Schnellstart lokal

```bash
npm install
cp .env.example .env.local
npm run hash-password -- "dein starkes Passwort mit mindestens 12 Zeichen"
# Ausgabe (ADMIN_PASSWORD_HASH=...) in .env.local eintragen
npm run dev
```

* Webseite: http://localhost:3000
* Konfigurator: http://localhost:3000/konfigurator
* Admin: http://localhost:3000/admin
* Tests: `npm test`
* Typen prüfen: `npm run typecheck`

Ohne `DATABASE_URL` speichert die lokale Entwicklung in `.data/kv.json`. Ohne `RESEND_API_KEY` werden keine Mails gesendet, die Anfrage ist aber trotzdem gespeichert und im Admin sichtbar.

## Deployen auf Vercel

1. Projekt in ein Git Repository legen und bei Vercel importieren.
2. **Speicher:** Im Vercel Marketplace die Integration "Neon" (Postgres) hinzufügen. Sie setzt `DATABASE_URL` automatisch. Warum Neon: Wir brauchen nur eine einzige Tabelle `kv` (Schlüssel und JSON). Konfiguration und Anfragen sind kleine Dokumente, dafür ist Postgres von Neon die einfachste Lösung. Die Tabelle legt die App beim ersten Start selbst an.
3. **Mail:** Konto bei Resend anlegen, Domain `onmedia-edit.de` verifizieren, API Schlüssel erzeugen.
4. **Umgebungsvariablen** in Vercel eintragen (siehe `.env.example`): `ADMIN_PASSWORD_HASH`, `DATABASE_URL`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_TO`, `NEXT_PUBLIC_SITE_URL`, optional `BLOB_READ_WRITE_TOKEN`.
5. Deployen. Danach unter Settings, Domains, zuerst eine Subdomain wie `neu.onmedia-edit.de`, nach der Prüfung die Hauptdomain `onmedia-edit.de` hinzufügen und den CNAME Eintrag beim Domainanbieter setzen.

Ohne `DATABASE_URL` läuft die App auf Vercel nur mit flüchtigem Speicher. Das ist zum Ausprobieren gedacht, nicht für den Livebetrieb.

## Admin Passwort

Das Passwort steht nie im Code. Erzeuge den Hash mit `npm run hash-password -- "dein Passwort"` und trage die Ausgabe als `ADMIN_PASSWORD_HASH` ein. `ADMIN_PASSWORD` im Klartext funktioniert auch, ist aber nur für schnelle Tests gedacht.

Schutz: serverseitige Sitzungen (8 Stunden, Cookie `httpOnly`, `sameSite=strict`), fünf Fehlversuche pro 15 Minuten und IP, Herkunftsprüfung bei Änderungen.

## Werte ändern

* **Im Browser:** `/admin`. Dort änderst du Schritte, Optionen, Reihenfolge, Texte, Stufen, Einkaufswerte, Margentabelle, Zusätze, Mindestwerte und Rabatte.
* **Ablauf:** "Entwurf speichern", dann "Vorschau öffnen" (zeigt den Entwurf nur dir), dann "Veröffentlichen". Jede Veröffentlichung ist eine Version. Unter "Versionen" kannst du zurücksetzen.
* **Preis Simulator:** Warenkorb zusammenklicken und Einkauf, Verkauf, Marge und Gewinn pro Monat sehen. Er rechnet mit dem gespeicherten Entwurf.
* **Startwerte im Code:** `src/lib/seed.ts`. Sie gelten, solange noch nichts veröffentlicht wurde.

## Preislogik

`src/lib/pricing.ts`, getestet in `src/lib/pricing.test.ts`.

* Verkaufspreis = Einkauf geteilt durch (1 minus Marge). 10 Euro Einkauf bei 30 Prozent Marge ergeben 14,29 Euro.
* Die Marge kommt aus der Margentabelle (Einkaufsklasse), pro Posten. Jeder Posten kann eine eigene Marge haben.
* Kurzvideos: Einkauf pro Video je Aufwandsstufe. Langvideos: Einkauf pro 5 Minuten fertiger Länge, mal Länge, je Aufwandsstufe.
* Zusätze gelten pro Video, außer Pauschalen (Veröffentlichung pauschal, Beratung, Onboarding).
* Startrabatt: senkt die Marge im ersten Monat um X Punkte, nie unter die Mindestmarge. Der Kunde sieht nur den Rabatt in Euro.
* Rundung auf volle oder halbe Euro, pro Zeile. Die Summe ist die Summe der Zeilen.
* Unter der Mindestzusammenarbeit gibt es keinen Preis, nur einen freundlichen Hinweis.

Die Berechnung läuft auf dem Server (`/api/quote`). Der Browser bekommt nur fertige Verkaufspreise. Ein Test prüft, dass weder die öffentliche Konfiguration noch das öffentliche Angebot Einkauf oder Marge enthalten.

## Aufbau

```
src/lib/seed.ts          alle Startwerte
src/lib/types.ts         Datenmodell
src/lib/pricing.ts       Preisformel (rein, getestet)
src/lib/sanitize.ts      entfernt alle Geldwerte vor der Auslieferung
src/lib/store.ts         Speicher (Neon Postgres, lokal Datei)
src/lib/config-store.ts  Entwurf, Veröffentlichung, Versionen
src/lib/auth.ts          Login, Sitzungen, Rate Limit
src/lib/mail.ts          Mailversand über Resend
src/lib/hooks.ts         leere Schnittstelle für spätere KI Antwortvorschläge
src/components/          Konfigurator, Skizze, Admin
src/app/api/             quote, request, custom, admin/*
```

## Admin Panel abschalten

`ADMIN_ENABLED=false` setzen. Dann liefert `/admin` einen 404, alle Admin Schnittstellen sind aus, und der Konfigurator läuft mit der zuletzt veröffentlichten Konfiguration (oder dem Seed) weiter.

## Platzhalter

* Alle Zahlen in `seed.ts` sind Annahmen. Besonders die Einkaufswerte der Langvideos und die Zusätze trägst du selbst ein.
* Impressum und Datenschutz stammen aus den Angaben der alten Seite, angepasst an die neue Technik (Admin, Reiter Rechtstexte). Nicht rechtlich geprüft: bitte prüfen lassen.
* Die AGB der alten Seite sind nicht übernommen.
* Hook für die spätere KI Antwort: `src/lib/hooks.ts`, aktuell leer.

## Kundenportal, Einreichung und Cutter

Unter `/kunde` loggen Kunden sich ein, unter `/cutter` die Cutter, verwaltet wird alles im Admin unter **Kunden**.

- **Rollen:** Admin (alles), Kunde (nur eigene Daten), Cutter (nur Status, Link zum fertigen Video, Hinweis, Rückfrage und Zähler plus eins, nur für Kunden in seinem Bereich). Die Rechte prüft der Server in `src/lib/videos.ts`, `src/lib/cutters.ts` und den Routen unter `src/app/api`. Tests: `src/lib/portal.test.ts`.
- **Einreichung:** pro Kunde im Admin ein Schalter. Der Kunde reicht Titel, Link zum Rohmaterial (nur https, nur freigegebene Anbieter), Briefing und weitere Angaben ein. Es werden nur Links gespeichert, keine Videodateien.
- **Board:** Warteschlange, In Bearbeitung, Fertig. Kunden lesen, Cutter und Admin ziehen Karten. Fertig braucht den Link zum fertigen Video und das Format, zählt genau einmal im Zähler.
- **Vertragsperioden:** Sie beginnen am Abschlusstag (Beginn 30.11. heißt Perioden ab 30.11., 30.12. und so weiter). Zähler und Änderungswünsche folgen dieser Periode. Ein Monatswechsel-Job ist deshalb nicht nötig, vorgemerkte Änderungen werden beim nächsten Aufruf aktiv.
- **Dokumente:** PDFs bis 3 MB liegen in der Datenbank, Kunden laden über Links, die 5 Minuten gelten. Das Signieren nutzt `PORTAL_SECRET` (sonst ersatzweise `ADMIN_PASSWORD_HASH`). Setze `PORTAL_SECRET` in Vercel auf einen langen Zufallswert.
- **Passwörter:** Der Admin vergibt das Startpasswort oder erzeugt einen Einmal-Link (72 Stunden). Der Kunde ändert das Startpasswort einmal selbst, danach nur der Admin.
- **Mails:** Resend wie bisher (`RESEND_API_KEY`, `MAIL_FROM`, `MAIL_TO`). Ohne Schlüssel passiert nichts, die Aktion ist trotzdem gespeichert.
- **Beispieldaten lokal:** `npm run seed-demo` (läuft nur ohne `DATABASE_URL`).

Noch nicht gebaut: Zwei-Faktor-Anmeldung, automatische Erinnerungs-Mails, Aufbewahrungsfristen als automatischer Job (im Admin gibt es dafür "Alte Einreichungen jetzt löschen").
