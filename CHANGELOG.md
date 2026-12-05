# Changelog V2 (Branch `v2`, nur Preview)

Zeitangaben: Datum und Uhrzeit (Berlin) der letzten Bearbeitung der jeweiligen Hauptdatei am 05.12.2026. Alles auf Branch `v2`, nichts in Production.

## Teil A: Ablauf in 4 Schritten
2026-12-05 13:10. `ConfiguratorV2.tsx`, `/konfigurator`. Schritte Art/Menge/Nutzung, Material und Look, Extras, Ergebnis. Voreinstellung 7 Kurzvideos, Look Clean, 98 Euro. Feste untere Leiste mit Preis und Weiter, "Schritt X von 4". Beratung, Onboarding und Lieferung sind Schalter in der Gruppe "Lieferung und Service" (sie ändern den Preis). Aufpreis "+X Euro" bei jedem Schalter. Alte Version unter `/konfiguratorV1` (noindex).

## Teil B: Aufwand als Baukasten (Schalter AUFWAND_BAUKASTEN)
2026-12-05 13:02. `konfigurator.config.ts`, `pricing-v2.ts`. Keine Frage nach einfach/mittel/aufwendig mehr, Minuten je Option, Stufe wird berechnet (Schwellen 26 und 48 Minuten, in `konfigurator.config.ts`; zuerst 15 und 30, das trieb Preise stark hoch, siehe docs/VERGLEICH_V2.md). Minuten und Stufe verlassen den Server nicht. Aus (`AUFWAND_BAUKASTEN=false`): feste Stufe einfach, nur Bestandsoptionen.

## Teil C: Langvideos
2026-12-05 13:10. Standard 1 Langvideo (10 Min) statt 2, Menge per Stepper, Aufpreis vor dem Klick sichtbar.

## Teil D: White Label und Agenturen
2026-12-05 13:05. "White Label" als Nutzung im Konfigurator, Kasten `AgencyBox` direkt darunter und im Ergebnis, ebenso ab 20 Videos pro Monat (Schalter AGENTUR_VOLUMEN_TRIGGER, Standard an). Agenturen-Reiter auf der Startseite. Ursache der 7 Klicks ohne Auswahl: "White Label" gab es nur als Demo-Schalter im Startseiten-Studio, nicht im Konfigurator.

## Teil E: Ergebnis und Probevideo
2026-12-05 13:10 und 13:08 (Danke-Seite). Preis, Zusammenfassung in höchstens 4 Zeilen, Satz "Unverbindlich ...", Probevideo-Formular (Name, E-Mail, optional Profil), daneben Direkt anfragen, Gespräch, WhatsApp (bei White Label gleichwertig nebeneinander). `/api/request2` speichert Konfiguration, Preis, Aufwand je Video und Monat, Stufe, Quelle, Profil. Danke-Seite: nächster Schritt mit WhatsApp und Frist aus `PROBE_LIEFERFRIST_TEXT`. Schnellpfad `?pfad=schnell` (auch `?probe=1` und `/individuelle-anfrage?probe=1`).

## Teil F: Startseite mobil
2026-12-05 13:05. Hero mit Preisanker "ab 98 Euro im Monat", zwei Buttons, feste Leiste mit Probevideo und Preis berechnen, Reihenfolge Hero, Probevideo, So läuft es (3 Schritte), Referenzen (gekürzt), Für wen, Leistungen, Preise, Lieferzeit, FAQ, Abschluss. Tippflächen mindestens 44 px.

## Teil G: Messung
2026-12-05 13:07. Neue Ereignisse über den vorhandenen Mechanismus (`evt`, Art `evt`): konfigStepView, konfigOptionToggle (serverseitig, mit Minuten), konfigPresetSelect, konfigResultView, probeClick, probeSubmitSuccess/Error, directSubmitSuccess/Error, whatsappClick, calClick, whiteLabelSelect, stickyBarClick. Abschnitte laufen weiter über das bestehende `sec`-Ereignis (neue Abschnitts-IDs `probevideo`, `so-laeuft-es`). Klickliste zeigt alle Klicks ab 1 (`analytics.ts`, `top(clicks, 40)`, keine Schwelle). Ereignistabelle im Admin und im PDF-Bericht. In Preview-Versionen wird nicht gemessen.

## Überarbeitung 2026-12-05 (nach erstem Test)
- Startseite: Leiste unten wieder als Timeline (auch am Handy). "Gratis Probevideo" und "Preis berechnen" erscheinen darüber, nur wenn kein anderer dieser Buttons im Bild ist. Oben als Referenz nur das Kundenbild (Red Bull Driftbrothers), Klick scrollt zu den Referenzen. Keine Videos mehr oben.
- Konfigurator: kein Look und keine Beispielclips mehr. Material steht auf der Seite Schnitt. Jede Kategorie (Schnitt, Text und Grafik, Ton, Bild, Lieferung und Service) hat eine eigene Seite, alle Elemente immer sichtbar, kein "Mehr". Kurzweg (Schritt 1, dann Ergebnis) nur bei White Label. Thumbnail statt Vorschaubild, bei Langvideos 1 bis 3 wählbar. Beschreibung (optional) im Formular.
- Admin: neuer Reiter "Konfigurator V2" (Elemente ändern, ausblenden, hinzufügen, Preise, Minuten, Stufengrenzen). Gespeichert in der Datenbank unter `konfigurator:v2`, wirkt sofort. Ohne Speichern gelten die Werte aus `konfigurator.config.ts`.
- Mindestlaufzeit entfernt: Texte, FAQ, Preisfakten, AGB § 10 (neu: Vertragslaufzeit und Kündigung), Konfigurator, Kundenbereich (Standard 0 Monate). Gespeicherte Texte in der Live-Datenbank müssen beim Livegang mit `npm run live-config` angepasst werden.

## V2 Hero und Ablauf (2026-12-05, Branch v2)
- Hero neu: "ab 14 € pro Video" als Hauptargument, "Oder ab 98 € im Monat" klein darunter; Probevideo als einziger Hauptbutton, Preis berechnen als Zweitbutton; Chips, Vorher/Nachher-Loop (Platzhalter bis zum echten Video in `V2.heroLoop.src`), Mini-Ablauf, Beweisleiste mit Driftbrothers und Kundennamen (Logos als Text, bis Dateien da sind).
- Navigation: "Preis berechnen" als Outline-Button, Timecode und Dateilabel entfernt.
- Ablauf animiert (FlowShowcase): Linie füllt sich beim Scrollen, kleine Szenen je Schritt, ausführlichere Texte; respektiert reduzierte Bewegung.
- Richtwert-Rechner vom Hero in den Abschnitt Preise verschoben (nutzt /api/quote2).
- Timeline unten repariert: Springen und Abspielen scrollen jetzt sofort statt weich.
- Mindestlaufzeit steht bewusst nicht in der Fußnote (vorher komplett entfernt).

## Konfigurator V3 (2026-12-05, Branch v2)
- Neue Preislogik nach `Konfigurator_V3_Preislogik.md`: feste Verkaufspreise, keine Einkaufspreise, Margen, Stufen oder Aufwandsminuten. Code in `src/lib/pricing-v3.ts`, Preise in `src/lib/konfigurator.config.ts`, Tests mit allen Beispielen der Datei in `pricing-v3.test.ts`.
- Neue Schritte: Für wen (White Label ändert den Preis nicht), Wo soll das Video laufen (Plattformen bestimmen Kurz- und Langtopf), Material und Wirkung, Text und Grafik, Ton, Bild, Lieferung und Service, Ergebnis. Alltagsfragen mit Erklärtext, Aufpreis an jeder Antwort.
- Mengenrabatt (voll auf Grundpreis, halb auf Optionen) und Erstmonatsrabatt 10 Prozent werden im Ergebnis gezeigt. Onboarding Pflicht, gestaffelt nach Monatspreis.
- Admin-Reiter "Konfigurator V3": alle Preise als Zahlenfelder, mit Zurücksetzen. Das Hinzufügen eigener Optionen entfällt (die Struktur ist jetzt fest).
- Offen laut Datei: Frage nach der Länge des Rohmaterials, LinkedIn und Facebook als Plattformen.
- Konfigurator: Preis je Video groß in Orange an jeder Antwort (bei Auswahlgruppen im Vergleich zur gewählten Antwort, auch als Ersparnis mit Minus), der Unterschied im Monat klein darunter. Gesamtpreis unverändert.

## Teil: Alle Texte im Admin bearbeitbar
Startseite, Hero, Ablauf, Agentur-Kasten, Konfigurator V3 (alle 8 Schritte) und Danke-Seite lesen ihre Texte aus den Beschriftungen (`src/lib/texts.ts`, im Admin unter den Beschriftungen gruppiert). Neue Texte werden beim Laden automatisch ergänzt, bestehende Live-Werte, Referenzen (Bilder, Links) und Preise werden nie überschrieben.
