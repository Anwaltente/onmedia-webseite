# Changelog

## V3 (Branch `v3-release`, Stand 2026-12-07)

Rollback: Tag `pre-v3-release-2026-12-07` (Stand vor dem Umbau). Nur als Preview, nicht in Production.

- 2026-12-07 Vorbereitung: Tag gesetzt, Code gelesen, Preisfragen geklärt (Ton, Musik und Soundeffekte entfallen samt Preis, Monatliche Beratung nur bei Monatsmenge, Preis pro Video nach Vorschlag, Kundenmail über Resend).
- 2026-12-07 Teil A: Hero und feste Leiste, "Preis berechnen" ist Hauptbutton, "Gratis Probevideo" der zweite.
- 2026-12-07 Teil B: Schritt Ton entfällt, Color Correction bei Text und Grafik, Hochladeservice, 24H Express Lieferung, Monatliche Beratung (75 Euro pro Monat) ersetzt Beratung und erweitertes Onboarding. Der Schritt Bild erscheint nur noch bei Langvideos (Thumbnails). Preisvergleich in `PREISVERGLEICH.md`.
- 2026-12-07 Teil C: Preis pro Video ist die große Zahl (Konfigurator, Leiste, Ergebnis, Mails, WhatsApp), Monatspreis klein und nur bei Monatsmenge, Langvideo eigene Zeile, Beratung als Zeile "plus 75 Euro pro Monat".
- 2026-12-07 Teil D: Ergebnisseite mit Konfiguration speichern (E-Mail Pflicht), WhatsApp und persönlichem Angebot (Cal.com ab 1.000 Euro, 20 Videos oder White Label, Schwellen in der Config), neue Danke-Seite, Mail an den Kunden und an uns.
- 2026-12-07 Teil E: Instagram-Link im Footer.
- 2026-12-07 Teil F: Neue Ereignisse heroCtaClick, konfigResultView (erweitert), emailFieldFocus, emailSaveSubmitSuccess, emailSaveSubmitError, probeCheckboxToggle, whatsappClick, calClick, calBoxShown, ownInstagramClick.

### Nachtrag (2026-12-07)
- Schritt Bild entfällt, Thumbnails stehen jetzt in "Lieferung und Service" (nur bei Langvideos). Der Konfigurator hat damit 6 Schritte.
- Danke-Seite nennt den Preis pro Video (aus dem Browser des Besuchers, sessionStorage).
- Richtwert-Rechner auf der Startseite: Preis pro Video ist die Hauptzahl. Der Regler wirkt über eine Staffel (Preis pro Video ab 7, 30, 60, 100 Videos, aktive Stufe leuchtet) und den Monatspreis darunter. Bei Nach Bedarf gibt es keinen Regler.
