@AGENTS.md

# ON-Media Webseite: Arbeitsregeln für jeden Rechner

Next.js 16 (App Router), Neon Postgres, Vercel. Live: https://www.onmedia-edit.de. Repository: GitHub `Anwaltente/onmedia-webseite`, Branch `main`.

## Einrichtung auf einem neuen Rechner
Siehe README, Abschnitt "Auf einem anderen Rechner weiterarbeiten". Kurz: `git clone`, `npm ci`, `.env.local` aus `.env.example` (ohne `DATABASE_URL`, dann läuft lokal alles mit einer Datei), für Live-Daten `.env.production.local` per `vercel env pull`.

## Arbeitsweise
- Änderungen als Commits auf `main`, pushen: Vercel deployt automatisch, dann ist es live. Vor dem Push `npm run typecheck` und `npm test`.
- Rückgängig machen: Code mit `git revert <commit>` und pushen. Texte und Preise im Admin unter "Versionen" oder mit dem Backup `backup:config:<Zeitpunkt>`.
- Texte, Preise und Einstellungen liegen in der Datenbank (Schlüssel `config:published`), nicht nur im Code. `src/lib/seed.ts` gilt nur als Startwert und für fehlende Felder. Eine Textänderung braucht deshalb oft beides: Seed im Code und Live-Wert per `npm run live-config` (zeigt zuerst nur die Änderung, `--apply` veröffentlicht mit Backup und Version).
- Auf Seed neu hinzugefügte Beschriftungen (`ui`) werden automatisch ergänzt, bestehende Live-Werte nicht überschrieben.
- Nie Zugangsdaten, `DATABASE_URL` oder Berichte mit Besucherdaten committen (`.env*.local` und `Berichte/` sind ignoriert).

## Texte und Stil
- Deutsch, Du-Form, Schreibweise "ON Media" (ohne Bindestrich). Keine langen Gedankenstriche. Bindestriche in Zusammensetzungen (zum Beispiel "Creator-Kanal").
- Nichts erfinden: keine Zahlen, Referenzen oder Versprechen, die der Inhaber nicht genannt hat.
- Preise sind netto, Richtwerte. Einkauf und Marge verlassen nie den Server (`sanitize.ts`).

## Besuchermessung (eigene, ohne Cookies, mit Einwilligung genauer)
- Code: `src/lib/analytics.ts`, `src/components/Tracker.tsx`, Admin-Reiter "Statistik". Besucher = Hash aus Tag, IP und Browser, IP wird nicht gespeichert. Admin-Besuche und Do-Not-Track werden nicht gemessen.
- Startseite (Feinmessung): `src/components/new/NwTrack.tsx` und `src/lib/nw-track.ts` melden gebündelt (Typ `nw`): Scrolltiefe, Zeit je Abschnitt, Paketkarten, FAQ, Formularfelder (nur Name, Dauer, Länge, nie Inhalt), Abbruch, Wiederholungsklicks, Web Vitals, Fehler. Auswertung: `src/lib/analytics-neu.ts`, Admin-Reiter Statistik, Ansicht "Startseite".
- Einwilligung: `src/lib/consent.ts` und `MetaPixel.tsx`. Schlüssel `om-consent-v2` im lokalen Speicher. Nur mit "Zustimmen": Meta Pixel (`NEXT_PUBLIC_META_PIXEL_ID`) und eine zufällige Besucher-Kennung (`om-vx`) mit Besuchsnummer und Erstkontakt, die bei der Anfrage mitgespeichert werden. Wer neue Kennungen oder Dienste einbaut, ergänzt `CookieInfo.tsx` und den Datenschutztext (Seed in `site.ts` und live per Skript).
- Texte der Startseite: Standard in `src/lib/new-texts.ts`, Änderungen im Admin unter Startseite > "Startseite (aktuell)" (`site.neu`, Pfad als Schlüssel). Neue Texte also immer in `N` anlegen, dann sind sie im Admin editierbar.
- Werbelinks: `/go/<kürzel>` leitet weiter und setzt die Kampagne, verwaltet im Admin unter Statistik.
- Bericht als PDF: `npm run report` (letzte 24 Stunden), `npm run report -- 72` (72 Stunden). Braucht `.env.production.local` und Chrome. Er nennt nur Zahlen, die Deutung kommt danach.
- Roboter: mehrere Klicks in derselben Sekunde werden herausgerechnet. Besucher ohne Aktivität (0 Sekunden) sind nur teilweise Roboter, deshalb gibt es die Zahl "Davon aktiv".

## Konfigurator-Stand
- Voreinstellung ist der Mindestpreis 98 Euro (7 Kurzvideos, einfach). Der Werbeslogan "Ab 98 Euro" muss damit übereinstimmen: Menge, Marge der Stufe "einfach" und `settings.minMonthly` zusammen ändern und testen (`pricing.test.ts`).
- Das kostenlose Probevideo ist immer das Ergebnis des Konfigurators: Der Abschluss zeigt den Preis, fragt aber ein Probevideo an.
- Offener Vorschlag, nicht gebaut: drei feste Pakete (Starter, Wachstum, Pro) mit Empfehlung, damit "Aufwand" und "Extras" nicht selbst eingestuft werden müssen.
