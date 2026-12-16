import { AGB_TEXT } from "./agb";
import { TEXT_DEFS } from "./texts";
/**
 * Webseiten-Inhalte (alles, was kein Preis ist). Liegt als `site` in der Config, damit Entwurf,
 * Veröffentlichen, Versionen und Vorschau für Webseite und Konfigurator gemeinsam funktionieren.
 *
 * Platzhalter wie {expressHours} werden beim Ausliefern aus `terms` gefüllt (siehe publicSite).
 * So steht jede Lieferzeit nur an EINER Stelle im Admin.
 */

export type Terms = {
  starterFirstDraftHours: number;
  starterTotalDays: number;
  standardHours: number;
  expressHours: number;
  longDaysPer10Min: number;
  correctionRounds: number;
};

export type Faq = { id: string; q: string; a: string; enabled: boolean };
export type Reference = {
  id: string; title: string; client: string; anonymous: boolean; industry: string;
  videoUrl: string; thumb: string; beforeUrl: string; afterUrl: string;
  /** Weitere YouTube/Vimeo-Links und Bilder, erscheinen als Auswahl unter dem Monitor. */
  videos: string[]; images: string[];
  task: string; result: string; tags: string[]; since: string; link: string; published: boolean;
};
export type Testimonial = {
  id: string; quote: string; name: string; role: string; company: string; photo: string;
  approvedBy: string; approvedOn: string; published: boolean;
};
export type Stat = { id: string; label: string; value: string; asOf: string; enabled: boolean };
export type MediaItem = { id: string; name: string; url: string };
/** Ein betreuter Instagram Kanal. Erscheint als "Posting" im Instagram Raster und führt zum Profil. */
export type InstaChannel = { id: string; name: string; handle: string; url: string; image: string; note: string; published: boolean };

/** Profil Link: eigene https Adresse, sonst aus dem Handle gebaut. Leer, wenn beides fehlt. */
export function instagramUrl(c: Pick<InstaChannel, "url" | "handle">): string {
  const u = c.url.trim();
  if (/^https:\/\//i.test(u)) return u;
  const h = c.handle.trim().replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? `https://www.instagram.com/${h}/` : "";
}

export type HomeSectionId = "hero" | "audience" | "flow" | "services" | "proof" | "reliability" | "portal" | "faq" | "cta" | "trial" | "pricing" | "about";

export type SiteConfig = {
  terms: Terms;
  contact: { email: string; phone: string; whatsapp: string; bookingUrl: string; social: { label: string; url: string }[] };
  promos: {
    banner: { enabled: boolean; text: string; linkLabel: string; linkUrl: string; start: string; end: string };
    trial: { enabled: boolean; label: string; text: string; terms: string };
  };
  sections: { id: HomeSectionId; enabled: boolean }[];
  hero: { eyebrow: string; title: string; sub: string; primary: string; custom: string; trialCta: string; miniLabel: string; miniNote: string; miniButton: string };
  audience: {
    title: string;
    items: { id: string; tab: string; headline: string; text: string; examples: string[]; button: string }[];
  };
  flow: { title: string; intro: string; steps: { title: string; text: string; badge: string }[] };
  services: { title: string; intro: string; items: { title: string; text: string }[] };
  proof: { title: string; intro: string; emptyTestimonials: string; testimonialsTitle: string };
  reliability: { title: string; promise: string; correction: string; includedTitle: string; included: string[]; extraTitle: string; extra: string[]; note: string };
  /** Preise und Rahmen: Eckdaten, drei Einstiege (Einstieg, regelmäßig, Agentur) und ein Hinweis. Keine eigenen Preise, nur Orientierung. */
  pricing: { title: string; lead: string; facts: string[]; tiers: { title: string; text: string; button: string }[]; note: string };
  /** Probevideo: so funktioniert es in drei Schritten. */
  trial: { title: string; lead: string; steps: string[]; button: string };
  faq: { title: string; items: Faq[] };
  cta: { title: string; text: string; primary: string; secondary: string };
  /** Über mich: Logo, Name, Textblöcke und aufklappbare Historie. */
  about: { title: string; logo: string; name: string; role: string; blocks: { title: string; text: string }[]; historyTitle: string; history: { years: string; text: string }[] };
  /** Hinweis auf den Kundenbereich auf der Startseite. */
  portal: { title: string; lead: string; steps: string[]; points: string[]; button: string };
  references: Reference[];
  testimonials: Testimonial[];
  stats: Stat[];
  legal: { impressum: string; datenschutz: string; agb: string };
  seo: { home: SeoPage; konfigurator: SeoPage; individuell: SeoPage };
  design: { defaultTheme: "system" | "light" | "dark" };
  media: MediaItem[];
  instagram: InstaChannel[];
  /** Kleine Beschriftungen auf der Seite (Navigation, Monitor, Balken, Fußzeile), alle im Admin änderbar. */
  labels: Record<string, string>;
  /** Geänderte Texte der Startseite (Schlüssel = Pfad, zum Beispiel "faq.items.3.a"). Leer = Standardtext aus dem Code. */
  neu: Record<string, string>;
};
export type SeoPage = { title: string; description: string; image: string };

const ref = (id: string, title: string, client: string, industry: string, since: string, task: string, link: string, tags: string[]): Reference => ({
  id, title, client, anonymous: false, industry, videoUrl: "", thumb: "", beforeUrl: "", afterUrl: "", videos: [], images: [], task, result: "", tags, since, link, published: true,
});

/** [Schlüssel, Gruppe, Name im Admin, Standardtext]. Neue Beschriftung = eine Zeile hier, der Admin zeigt sie automatisch. */
const BASE_LABEL_DEFS: [string, string, string, string][] = [
  ["navFlow", "Navigation", "Menü: Ablauf", "Ablauf"], ["navTracks", "Navigation", "Menü: Leistungen", "Leistungen"],
  ["navRefs", "Navigation", "Menü: Referenzen", "Referenzen"], ["navFaq", "Navigation", "Menü: FAQ", "FAQ"],
  ["headerFile", "Navigation", "Dateiname oben", "ON_MEDIA_PROJEKT.seq"],
  ["dockHero", "Zeitleiste unten", "Start", "START"], ["dockAudience", "Zeitleiste unten", "Für wen", "FÜR WEN"], ["dockFlow", "Zeitleiste unten", "Ablauf", "ABLAUF"],
  ["dockServices", "Zeitleiste unten", "Leistungen", "LEISTUNGEN"], ["dockProof", "Zeitleiste unten", "Referenzen", "REFERENZEN"],
  ["dockReliability", "Zeitleiste unten", "Lieferzeit", "LIEFERZEIT"], ["dockFaq", "Zeitleiste unten", "FAQ", "FAQ"], ["dockCta", "Zeitleiste unten", "Abschluss", "EXPORT"],
  ["clipWord", "Zeitleiste unten", "Wort vor der Nummer", "CLIP"],
  ["heroChip1", "Start: Kurzbelege", "Beleg 1", "Preis vorab sichtbar"], ["heroChip2", "Start: Kurzbelege", "Beleg 2", "Entwurf nach {starterFirstDraftHours} h"], ["heroChip3", "Start: Kurzbelege", "Beleg 3", "Kein Videocall nötig"],
  ["monTitle", "Start: Monitor", "Titel", "PROGRAMMMONITOR · SEQ_01"],
  ["fxLut", "Start: Monitor", "Schalter 1", "Farblook"], ["fxLutHint", "Start: Monitor", "Schalter 1, Zeile", "Aus flach wird kräftig"],
  ["fxSubs", "Start: Monitor", "Schalter 2", "Untertitel"], ["fxSubsHint", "Start: Monitor", "Schalter 2, Zeile", "Wort für Wort"],
  ["fxAnim", "Start: Monitor", "Schalter 3", "Animation"], ["fxAnimHint", "Start: Monitor", "Schalter 3, Zeile", "Titel und Grafik"],
  ["fxWl", "Start: Monitor", "Schalter 4", "White Label"], ["fxWlHint", "Start: Monitor", "Schalter 4, Zeile", "Unter deiner Marke"],
  ["monLookRaw", "Start: Monitor", "Marke vorher", "LOOK: ROH (FLACH)"], ["monLookOn", "Start: Monitor", "Marke nachher", "LOOK: ON-MEDIA"],
  ["monBrand", "Start: Monitor", "Marke oben rechts", "ON-MEDIA"], ["monBrandWl", "Start: Monitor", "Marke: White Label", "DEINE MARKE"],
  ["monLower", "Start: Monitor", "Einblendung: Titel", "Dein Titel"], ["monLowerSub", "Start: Monitor", "Einblendung: Zeile", "Animation"],
  ["monWords", "Start: Monitor", "Untertitel-Beispiel", "Material schicken. Video bekommen."],
  ["monStatus0", "Start: Monitor", "Status 1", "ROHMATERIAL"], ["monStatus1", "Start: Monitor", "Status 2", "IN BEARBEITUNG"], ["monStatus2", "Start: Monitor", "Status 3", "FERTIG"],
  ["miniBillMonth", "Start: Richtwert", "Umschalter Monatsmenge", "Monatsmenge"], ["miniBillNeed", "Start: Richtwert", "Umschalter Nach Bedarf", "Nach Bedarf"],
  ["miniPerVideo", "Start: Richtwert", "Nach Bedarf: nach dem Preis", "Euro pro Video"], ["miniExample", "Start: Richtwert", "Nach Bedarf: Beispiel ({n} = Videos, {sum} = Euro)", "Bei {n} Videos: {sum} Euro im Monat"],
  ["miniTitle", "Start: Richtwert", "Titel", "RICHTWERT · INSPEKTOR"], ["miniPre", "Start: Richtwert", "Vor dem Preis", "ca."], ["miniUnit", "Start: Richtwert", "Nach dem Preis", "Euro pro Monat"],
  ["miniLadder", "Start: Richtwert", "Staffel: Überschrift", "So sinkt der Preis pro Video mit der Menge"], ["miniLadderFrom", "Start: Richtwert", "Staffel: Stufe (%n% = Videos)", "ab %n%"],
  ["miniMonthly", "Start: Richtwert", "Monatspreis klein (%sum% = Euro)", "Im Monat: %sum% Euro netto"], ["miniNoQty", "Start: Richtwert", "Nach Bedarf: Hinweis", "Keine feste Menge. Du zahlst pro Video, wenn du abgibst."],
  ["flowBarTitle", "Ablauf", "Titel: Schnittfenster", "SEQUENZ_02 · DEIN VIDEO"], ["flowRaw", "Ablauf", "Spur: Material", "MATERIAL"], ["flowCut", "Ablauf", "Spur: Schnitt", "Schnitt"],
  ["flowTitles", "Ablauf", "Spur: Titel", "Titel"], ["flowAudio", "Ablauf", "Spur: Ton", "Ton"],
  ["flowClipTitle", "Ablauf", "Clip 1", "Titel"], ["flowClipSubs", "Ablauf", "Clip 2", "Untertitel"], ["flowClipGfx", "Ablauf", "Clip 3", "Grafik"],
  ["flowFeedback", "Ablauf", "Feedback-Marker", "Feedback"], ["flowOk", "Ablauf", "Marker nach Korrektur", "OK"],
  ["flowDone", "Ablauf", "Fertig-Marke", "FERTIG"], ["flowDoneSub", "Ablauf", "Fertig-Zeile", "nach {starterTotalDays} Werktagen"],
  ["trackTitle", "Leistungen", "Titel: Spurenfenster", "SPUREN · WAS DU BEKOMMST"],
  ["refTitle", "Referenzen", "Titel: Fenster", "REFERENZEN"], ["refSince", "Referenzen", "Wort vor Jahr", "seit"], ["refResult", "Referenzen", "Wort vor Ergebnis", "Ergebnis:"],
  ["refChannel", "Referenzen", "Button: Kanal", "Zum Kanal"], ["refMore", "Referenzen", "Wort für weitere Medien", "Weitere"],
  ["tabYoutube", "Referenzen: Umschalter und Instagram", "Umschalter: YouTube", "YouTube"], ["tabInstagram", "Referenzen: Umschalter und Instagram", "Umschalter: Instagram", "Instagram"],
  ["tabAria", "Referenzen: Umschalter und Instagram", "Umschalter (Screenreader)", "Plattform wählen"], ["igTitle", "Referenzen: Umschalter und Instagram", "Titel Fenster", "INSTAGRAM · KANÄLE"],
  ["igIntro", "Referenzen: Umschalter und Instagram", "Zeile unter ON-Media", "Kanäle, die wir betreuen"], ["igOpen", "Referenzen: Umschalter und Instagram", "Text beim Überfahren", "Auf Instagram öffnen"],
  ["igChannels", "Referenzen: Umschalter und Instagram", "Wort für Anzahl", "Kanäle"],
  ["refWatch", "Referenzen", "Button: Videos ansehen", "Videos ansehen"], ["refBack", "Referenzen", "Button: zurück zum Bild", "Zurück zum Bild"], ["refVideo", "Referenzen", "Wort Video", "Video"],
  ["refBeforeAfter", "Referenzen", "Wort Vorher-Nachher", "Vorher-Nachher"], ["refPrev", "Referenzen", "Pfeil zurück (Screenreader)", "Vorheriger Kunde"], ["refNext", "Referenzen", "Pfeil weiter (Screenreader)", "Nächster Kunde"],
  ["videoConsent", "Referenzen", "Hinweis vor Video (optional)", ""],
  ["videoLoad", "Referenzen", "Button: Video laden", "Video laden"], ["videoPrivacy", "Referenzen", "Link: Datenschutz", "Datenschutz"],
  ["barExpress", "Lieferzeit", "Balken: Express", "Express"], ["barDraft", "Lieferzeit", "Balken: Entwurf", "Erster Entwurf"], ["barStandard", "Lieferzeit", "Balken: Größere Menge", "Größere Menge"],
  ["barTotal", "Lieferzeit", "Balken: Fertig", "Fertig mit Korrektur"], ["barLong", "Lieferzeit", "Balken: Langvideo", "Langvideo je 10 Minuten"],
  ["barDays", "Lieferzeit", "Wort für Werktage", "Werktage"],
  ["exportWord", "Abschluss", "Titel: Fenster", "EXPORT"], ["exportBusy", "Abschluss", "Status läuft", "RENDERT"], ["exportDone", "Abschluss", "Status fertig", "FERTIG"],
  ["whatsapp", "Abschluss und Fußzeile", "Link: WhatsApp", "WhatsApp"], ["booking", "Abschluss und Fußzeile", "Link: Termin", "Termin buchen"],
  ["footTagline", "Fußzeile", "Satz unter dem Logo", "Du filmst, wir schneiden."], ["footContact", "Fußzeile", "Spalte: Kontakt", "Kontakt"], ["footOffer", "Fußzeile", "Spalte: Angebot", "Angebot"],
  ["footLegal", "Fußzeile", "Spalte: Rechtliches", "Rechtliches"], ["footImprint", "Fußzeile", "Link: Impressum", "Impressum"], ["footPrivacy", "Fußzeile", "Link: Datenschutz", "Datenschutz"],
  ["navPortal", "Navigation", "Menü: Kundenbereich", "Kundenbereich"],
  ["dockPortal", "Zeitleiste unten", "Kundenbereich", "KUNDENBEREICH"],
  ["footPortal", "Fußzeile", "Link: Kundenbereich", "Kundenlogin"],
  ["homePortalCol1", "Startseite: Kundenbereich", "Spalte 1 im Beispiel-Board", "Eingereicht"],
  ["homePortalCol2", "Startseite: Kundenbereich", "Spalte 2 im Beispiel-Board", "In Arbeit"],
  ["homePortalCol3", "Startseite: Kundenbereich", "Spalte 3 im Beispiel-Board", "Fertig"],
  ["homePortalCard", "Startseite: Kundenbereich", "Beispiel-Karte im Board", "Reel Nr. 4"],
  ["homePortalTag", "Startseite: Kundenbereich", "Titel Beispielfenster", "KUNDENBEREICH · BEISPIEL"],
  ["homePortalMonth", "Startseite: Kundenbereich", "Beispiel: Balken Monat", "Videos in diesem Monat"],
  ["homePortalNext", "Startseite: Kundenbereich", "Beispiel: Balken Folgemonat", "Folgemonat angepasst"],
  ["homePortalTerm", "Startseite: Kundenbereich", "Beispiel: Balken Vertrag", "Vertrag und Kündigung"],
  ["pTitle", "Kundenbereich: Anmeldung", "Überschrift", "Kundenbereich"],
  ["pLoginIntro", "Kundenbereich: Anmeldung", "Text", "Melde dich an, um dein Paket und deine Videos zu sehen."],
  ["pEmail", "Kundenbereich: Anmeldung", "Feld E-Mail", "E-Mail-Adresse"],
  ["pPassword", "Kundenbereich: Anmeldung", "Feld Passwort", "Passwort"],
  ["pLoginBtn", "Kundenbereich: Anmeldung", "Button Anmelden", "Anmelden"],
  ["pLoginBusy", "Kundenbereich: Anmeldung", "Button wartet", "Einen Moment …"],
  ["pNoAccess", "Kundenbereich: Anmeldung", "Hinweis ohne Zugang", "Du hast noch keinen Zugang? Den bekommst du von uns nach Vertragsabschluss."],
  ["pLogout", "Kundenbereich: Anmeldung", "Button Abmelden", "Abmelden"],
  ["pPwTitle", "Kundenbereich: Erstes Passwort", "Überschrift", "Wähle dein eigenes Passwort"],
  ["pPwText", "Kundenbereich: Erstes Passwort", "Text", "Das Startpasswort von uns kannst du einmal ändern. Danach ändern wir es nur noch auf Anfrage."],
  ["pPwNew", "Kundenbereich: Erstes Passwort", "Feld neues Passwort", "Neues Passwort (mindestens 10 Zeichen)"],
  ["pPwRepeat", "Kundenbereich: Erstes Passwort", "Feld Wiederholung", "Passwort wiederholen"],
  ["pPwSave", "Kundenbereich: Erstes Passwort", "Button", "Passwort speichern"],
  ["pPwMismatch", "Kundenbereich: Erstes Passwort", "Fehler ungleich", "Die beiden Passwörter sind nicht gleich."],
  ["pHello", "Kundenbereich: Übersicht", "Begrüßung", "Hallo {name}"],
  ["pStatusActive", "Kundenbereich: Übersicht", "Status aktiv", "Vertrag aktiv"],
  ["pStatusCancel", "Kundenbereich: Übersicht", "Status gekündigt", "Kündigung eingegangen"],
  ["pPlanTitle", "Kundenbereich: Übersicht", "Titel Paket", "Dein Paket"],
  ["pPerMonth", "Kundenbereich: Übersicht", "Wort pro Monat", "pro Monat"],
  ["pNetto", "Kundenbereich: Übersicht", "Hinweis Preis", "Alle Preise netto, zuzüglich Umsatzsteuer."],
  ["pNoPrice", "Kundenbereich: Übersicht", "Wenn kein Preis", "Preis auf Anfrage"],
  ["pMonthTitle", "Kundenbereich: Übersicht", "Titel Videos im Monat", "Videos in diesem Monat"],
  ["pMonthBedarf", "Kundenbereich: Nach Bedarf", "Titel Abrechnungsübersicht (Nach Bedarf)", "Abrechnungsübersicht"],
  ["pBedarfNote", "Kundenbereich: Nach Bedarf", "Hinweis statt Folgemonat (Nach Bedarf)", "Du rechnest nach Bedarf ab: Du gibst ab, wann du willst, und zahlst pro Video. Eine Menge für den nächsten Monat musst du nicht ändern."],
  ["pBedarfCount", "Kundenbereich: Nach Bedarf", "Zähler (Nach Bedarf)", "abgegeben"],
  ["pShort", "Kundenbereich: Übersicht", "Wort Kurzvideos", "Kurzvideos"],
  ["pLong", "Kundenbereich: Übersicht", "Wort Langvideos", "Langvideos"],
  ["pOf", "Kundenbereich: Übersicht", "Wort von", "von"],
  ["pExtra", "Kundenbereich: Übersicht", "Wort mehr als gebucht", "mehr als gebucht"],
  ["pNoneBooked", "Kundenbereich: Übersicht", "Wenn nichts gebucht", "Nicht gebucht"],
  ["pHistory", "Kundenbereich: Übersicht", "Titel frühere Monate", "Frühere Monate"],
  ["pNextTitle", "Kundenbereich: Folgemonat", "Titel", "Nächsten Vertragsmonat anpassen"],
  ["pNextText", "Kundenbereich: Folgemonat", "Text", "Ändere Menge und Aufwand. Die Änderung gilt ab deinem nächsten Vertragsmonat am {date}. Bis dahin bleibt alles wie gebucht."],
  ["pNextEdit", "Kundenbereich: Folgemonat", "Button Anpassen", "Paket anpassen"],
  ["pNextSave", "Kundenbereich: Folgemonat", "Button Speichern", "Änderung speichern"],
  ["pNextUndo", "Kundenbereich: Folgemonat", "Button Zurücknehmen", "Änderung zurücknehmen"],
  ["pNextCancel", "Kundenbereich: Folgemonat", "Button Abbrechen", "Abbrechen"],
  ["pNextActive", "Kundenbereich: Folgemonat", "Zeile gespeichert", "Ab dem {date} gilt dein angepasstes Paket."],
  ["pNextPrice", "Kundenbereich: Folgemonat", "Zeile Preis", "Neuer Preis: etwa {amount} Euro pro Monat"],
  ["pContractTitle", "Kundenbereich: Vertrag", "Titel", "Vertrag"],
  ["pStart", "Kundenbereich: Vertrag", "Zeile Beginn", "Vertragsbeginn"],
  ["pTermEnd", "Kundenbereich: Vertrag", "Zeile Mindestlaufzeit", "Mindestlaufzeit"],
  ["pCancelFrom", "Kundenbereich: Vertrag", "Zeile Kündigung", "Kündigung möglich ab"],
  ["pCancelBtn", "Kundenbereich: Vertrag", "Button Kündigen", "Jetzt kündigen"],
  ["pCancelWait", "Kundenbereich: Vertrag", "Text zu früh", "Die Mindestlaufzeit läuft noch. Du kannst ab dem {date} kündigen."],
  ["pCancelOpen", "Kundenbereich: Vertrag", "Text möglich", "Die Mindestlaufzeit ist vorbei. Du kannst jetzt kündigen."],
  ["pCancelConfirm", "Kundenbereich: Vertrag", "Rückfrage", "Möchtest du wirklich kündigen?"],
  ["pCancelDone", "Kundenbereich: Vertrag", "Text gekündigt", "Deine Kündigung ist am {date} bei uns eingegangen. Wir melden uns bei dir."],
  ["pBack", "Kundenbereich: Allgemein", "Link zurück", "Zur Startseite"],
  ["nvOverview", "Kundenbereich: Reiter", "Reiter Übersicht", "Übersicht"],
  ["nvVideos", "Kundenbereich: Reiter", "Reiter Videos", "Videos"],
  ["nvDocs", "Kundenbereich: Reiter", "Reiter Dokumente", "Dokumente"],
  ["nvPlan", "Kundenbereich: Reiter", "Reiter Paket und Vertrag", "Paket und Vertrag"],
  ["nvAccount", "Kundenbereich: Reiter", "Reiter Konto", "Konto"],
  ["pExtraNote", "Kundenbereich: Übersicht", "Hinweis über Kontingent", "Du hast mehr Videos als gebucht. Jedes Zusatzvideo kostet etwa {amount} Euro."],
  ["pSlots", "Kundenbereich: Übersicht", "Plätze", "{used} von {limit} Plätzen belegt"],
  ["pOpenVideos", "Kundenbereich: Übersicht", "Zeile offene Videos", "Offene Videos"],
  ["pChangeStatus", "Kundenbereich: Folgemonat", "Status vorgemerkt", "Vorgemerkt: wartet auf unsere Bestätigung. Gilt ab dem {date}."],
  ["pChangeOk", "Kundenbereich: Folgemonat", "Status bestätigt", "Bestätigt. Gilt ab dem {date}."],
  ["pChangeNo", "Kundenbereich: Folgemonat", "Status abgelehnt", "Abgelehnt."],
  ["pChangeLate", "Kundenbereich: Folgemonat", "Hinweis nach Stichtag", "Der Stichtag für den nächsten Vertragsmonat ist vorbei. Deine Änderung gilt ab dem {date}."],
  ["bQueue", "Kundenbereich: Videos", "Spalte Warteschlange", "Warteschlange"],
  ["bProgress", "Kundenbereich: Videos", "Spalte In Bearbeitung", "In Bearbeitung"],
  ["bDone", "Kundenbereich: Videos", "Spalte Fertig", "Fertig"],
  ["bArchive", "Kundenbereich: Videos", "Archiv", "Frühere fertige Videos"],
  ["bEmpty", "Kundenbereich: Videos", "Leerzustand", "Noch kein Video eingereicht. Reiche dein erstes ein."],
  ["bEmptyCol", "Kundenbereich: Videos", "Leere Spalte", "Nichts hier."],
  ["bWish", "Kundenbereich: Videos", "Wunschtermin", "Wunschtermin"],
  ["bEta", "Kundenbereich: Videos", "Voraussichtlich fertig", "Voraussichtlich fertig bis"],
  ["bDownload", "Kundenbereich: Videos", "Button Download", "Video herunterladen"],
  ["bQuestion", "Kundenbereich: Videos", "Rückfrage", "Rückfrage"],
  ["bNote", "Kundenbereich: Videos", "Hinweis", "Hinweis von ON-Media"],
  ["bDoneOn", "Kundenbereich: Videos", "Fertig am", "Fertig am"],
  ["bDuplicate", "Kundenbereich: Videos", "Button Duplizieren", "Als Vorlage für eine neue Einreichung nutzen"],
  ["bSubmitNew", "Kundenbereich: Videos", "Button Neues Video", "Neues Video einreichen"],
  ["bFull", "Kundenbereich: Videos", "Hinweis voll", "Alle Plätze sind belegt. Sobald ein Video fertig ist, wird einer frei."],
  ["bFullEta", "Kundenbereich: Videos", "Hinweis voll mit Datum", "Alle Plätze sind belegt. Das nächste Video wird voraussichtlich bis {date} fertig."],
  ["bExpress", "Kundenbereich: Videos", "Marke Express", "Express"],
  ["bClose", "Kundenbereich: Videos", "Button Schließen", "Schließen"],
  ["bNoSubmit", "Kundenbereich: Videos", "Hinweis ohne Einreichung", "Die Einreichung läuft für dich weiter per Mail oder Chat."],
  ["sTitle", "Kundenbereich: Einreichung", "Titel", "Video einreichen"],
  ["sFTitle", "Kundenbereich: Einreichung", "Feld Titel", "Titel"],
  ["sFTitleHelp", "Kundenbereich: Einreichung", "Hilfe Titel", "Zum Beispiel: Reel Herbstaktion"],
  ["sFLink", "Kundenbereich: Einreichung", "Feld Link", "Link zum Rohmaterial"],
  ["sFLinkHelp", "Kundenbereich: Einreichung", "Hilfe Link", "Von Dropbox, Google Drive, WeTransfer oder OneDrive. Bitte Freigabe auf jeder mit Link."],
  ["sFProvider", "Kundenbereich: Einreichung", "Erkannter Anbieter", "Erkannt: {name}"],
  ["sFProviderNo", "Kundenbereich: Einreichung", "Anbieter unbekannt", "Dieser Anbieter ist nicht freigegeben."],
  ["sFLinkPw", "Kundenbereich: Einreichung", "Feld Link Passwort", "Passwort zum Link (optional)"],
  ["sFBrief", "Kundenbereich: Einreichung", "Feld Briefing", "Beschreibung und Briefing"],
  ["sFBriefHelp", "Kundenbereich: Einreichung", "Hilfe Briefing", "Was soll entstehen? Welcher Ton? Was soll vorkommen oder nicht?"],
  ["sFBriefPh", "Kundenbereich: Einreichung", "Beispieltext Briefing", "Zum Beispiel: Locker und schnell, Musik aus der Rohdatei, Logo am Ende, kein Sprechertext."],
  ["sCheck", "Kundenbereich: Einreichung", "Titel Checkliste", "Kurz prüfen vor dem Absenden"],
  ["sCheck1", "Kundenbereich: Einreichung", "Checkliste 1", "Die Freigabe des Links gilt für jeden mit Link"],
  ["sCheck2", "Kundenbereich: Einreichung", "Checkliste 2", "Alle Aufnahmen sind hochgeladen"],
  ["sCheck3", "Kundenbereich: Einreichung", "Checkliste 3", "Das Briefing nennt Ton, Länge und Wünsche"],
  ["sFWish", "Kundenbereich: Einreichung", "Feld Wunschtermin", "Wunschtermin"],
  ["sFEarliest", "Kundenbereich: Einreichung", "Frühester Termin", "Frühestens möglich: {date}"],
  ["sFEarlyWarn", "Kundenbereich: Einreichung", "Warnung Wunschtermin", "Dein Wunschtermin liegt vor dem frühesten Termin ({date}). Wir geben unser Bestes, planen aber mit diesem Datum."],
  ["sFRefs", "Kundenbereich: Einreichung", "Feld Referenzen", "Referenzen"],
  ["sFRefsHelp", "Kundenbereich: Einreichung", "Hilfe Referenzen", "Links zu Videos, die dir gefallen. Ein Link pro Zeile, bis zu 5."],
  ["sFFormat", "Kundenbereich: Einreichung", "Feld Format", "Format"],
  ["sFShort", "Kundenbereich: Einreichung", "Wort Kurz", "Kurz"],
  ["sFLong", "Kundenbereich: Einreichung", "Wort Lang", "Lang"],
  ["sFPlatform", "Kundenbereich: Einreichung", "Feld Plattform", "Plattform"],
  ["sFMinutes", "Kundenbereich: Einreichung", "Feld Länge", "Zielvideolänge in Minuten"],
  ["sFExtras", "Kundenbereich: Einreichung", "Feld Zusatzwünsche", "Zusatzwünsche aus deinem Paket"],
  ["sFAssets", "Kundenbereich: Einreichung", "Feld Musik Logos", "Musik, Logos, Schriften"],
  ["sFAssetsHelp", "Kundenbereich: Einreichung", "Hilfe Musik Logos", "Link oder kurzer Hinweis."],
  ["sFExpress", "Kundenbereich: Einreichung", "Feld Express", "Express in {hours} Stunden"],
  ["sOptional", "Kundenbereich: Einreichung", "Wort optional", "optional"],
  ["sSubmit", "Kundenbereich: Einreichung", "Button Absenden", "Video einreichen"],
  ["sSending", "Kundenbereich: Einreichung", "Button wartet", "Wird gesendet …"],
  ["sThanks", "Kundenbereich: Einreichung", "Bestätigung", "Danke, dein Video ist eingegangen. Voraussichtlich fertig bis {date}."],
  ["sTemplates", "Kundenbereich: Einreichung", "Feld Vorlage", "Vorlage"],
  ["sTplNone", "Kundenbereich: Einreichung", "Keine Vorlage", "Keine Vorlage"],
  ["sTplSave", "Kundenbereich: Einreichung", "Button Vorlage speichern", "Briefing als Vorlage speichern"],
  ["sTplName", "Kundenbereich: Einreichung", "Feld Name der Vorlage", "Name der Vorlage"],
  ["sTplDelete", "Kundenbereich: Einreichung", "Button Vorlage löschen", "Vorlage löschen"],
  ["platReel", "Kundenbereich: Einreichung", "Plattform Reel", "Reel"],
  ["platShort", "Kundenbereich: Einreichung", "Plattform Short", "Short"],
  ["platTiktok", "Kundenbereich: Einreichung", "Plattform TikTok", "TikTok"],
  ["platYoutube", "Kundenbereich: Einreichung", "Plattform YouTube", "YouTube"],
  ["platOther", "Kundenbereich: Einreichung", "Plattform Sonstiges", "Sonstiges"],
  ["exSubtitles", "Kundenbereich: Einreichung", "Zusatz Untertitel", "Untertitel"],
  ["exAnimation", "Kundenbereich: Einreichung", "Zusatz Animation", "Animation"],
  ["exThumbnail", "Kundenbereich: Einreichung", "Zusatz Thumbnail", "Thumbnail"],
  ["exPublishing", "Kundenbereich: Einreichung", "Zusatz Veröffentlichung", "Veröffentlichung"],
  ["dTitle", "Kundenbereich: Dokumente", "Titel", "Dokumente"],
  ["dEmpty", "Kundenbereich: Dokumente", "Leerzustand", "Für dich liegen noch keine Dokumente bereit."],
  ["dDownload", "Kundenbereich: Dokumente", "Button", "Herunterladen"],
  ["dVersion", "Kundenbereich: Dokumente", "Wort Version", "Version {n}"],
  ["aTitle", "Kundenbereich: Konto", "Titel", "Konto"],
  ["aMail", "Kundenbereich: Konto", "Zeile Zugangsadresse", "Deine Zugangsadresse"],
  ["aCompany", "Kundenbereich: Konto", "Feld Firmenname", "Firmenname"],
  ["aNotify", "Kundenbereich: Konto", "Schalter E-Mails", "E-Mails zu meinen Videos erhalten"],
  ["aSave", "Kundenbereich: Konto", "Button", "Speichern"],
  ["aSaved", "Kundenbereich: Konto", "Bestätigung", "Gespeichert."],
  ["aPwNote", "Kundenbereich: Konto", "Hinweis Passwort", "Dein Passwort kann nur noch ON-Media ändern. Schreib uns, wenn du ein neues brauchst."],
  ["footCookies", "Fußzeile", "Link: Cookies", "Cookies"],
  ["dockPricing", "Zeitleiste unten", "Preise", "PREISE"], ["dockTrial", "Zeitleiste unten", "Probevideo", "PROBE"],
  ["flowMore", "Ablauf", "Aufklapper unter den drei Schritten", "Details ansehen"],
  ["pricingCustom", "Preise und Rahmen", "Link: Individuelle Anfrage", "Größeres Projekt? Individuelle Anfrage"],
  ["relCorrTitle", "Lieferzeit", "Überschrift: Korrekturen", "Korrekturen"],
  ["footTerms", "Fußzeile", "Link: AGB", "AGB"],
  ["footPrice", "Fußzeile", "Link: Preis", "Preis berechnen"], ["footCustom", "Fußzeile", "Link: Individuelle Anfrage", "Individuelle Anfrage"],
];
export const LABEL_DEFS: [string, string, string, string][] = [...BASE_LABEL_DEFS, ...TEXT_DEFS];

export const seedSite: SiteConfig = {
  terms: {
    starterFirstDraftHours: 48, starterTotalDays: 3, standardHours: 48, expressHours: 24,
    longDaysPer10Min: 2, correctionRounds: 1,
  },
  contact: {
    email: "info@onmedia-edit.de",
    phone: "+49 (0) 1520 5490550",
    whatsapp: "https://wa.me/4915205490550",
    bookingUrl: "https://cal.com/on-media/15min",
    social: [],
  },
  promos: {
    banner: { enabled: false, text: "", linkLabel: "", linkUrl: "", start: "", end: "" },
    trial: {
      enabled: true,
      label: "Kostenloses Probevideo",
      text: "Wir schneiden ein Probevideo aus deinem Material. Kostenlos und ohne Verpflichtung.",
      terms: "Zum Prüfen der Qualität. Veröffentlichen oder nutzen darfst du es erst, wenn wir zusammenarbeiten.",
    },
  },
  sections: [
    { id: "hero", enabled: true }, { id: "audience", enabled: true }, { id: "flow", enabled: true }, { id: "services", enabled: true },
    { id: "proof", enabled: true }, { id: "trial", enabled: true }, { id: "pricing", enabled: true }, { id: "reliability", enabled: true }, { id: "portal", enabled: true }, { id: "about", enabled: false }, { id: "faq", enabled: true }, { id: "cta", enabled: true },
  ],
  hero: {
    eyebrow: "Videoschnitt für Social Media und YouTube",
    title: "Professioneller Videoschnitt\nfür Unternehmen, Agenturen und Creator.",
    sub: "Du lieferst das Material, wir liefern fertige Videos. Ohne eigenen Cutter, mit Preis vorab und fester Lieferzeit.",
    primary: "Preis berechnen",
    custom: "Individuelle Anfrage",
    trialCta: "Probevideo anfragen",
    miniLabel: "Wie viele Videos?",
    miniNote: "Richtwert, netto. Den genauen Preis stimmen wir danach ab.",
    miniButton: "Genauer berechnen",
  },
  audience: {
    title: "Für wen?",
    items: [
      {
        id: "agency", tab: "Für Agenturen",
        headline: "Videoschnitt für Agenturen: Kapazität, wenn du sie brauchst",
        text: "Du hast Aufträge, aber nicht genug Schnittkapazität? Wir schneiden im Hintergrund, auf Wunsch unter deiner Marke, und entlasten dich bei hoher Auftragslage. Kein festes Kontingent nötig: Du gibst ab, wann du willst, und zahlst pro Video.",
        examples: ["Zusätzliche Schnittkapazität", "Ohne eigene Festanstellung", "White-Label-Produktion", "Zuverlässig im Hintergrund"],
        button: "Kapazität berechnen",
      },
      {
        id: "business", tab: "Für Unternehmen und Selbstständige",
        headline: "Videoschnitt für Unternehmen: Videos, ohne selbst zu schneiden",
        text: "Du willst regelmäßig Videos für Social Media und YouTube veröffentlichen, aber das Schneiden kostet Zeit. Du filmst, wir machen das Material veröffentlichungsfertig. Dein Bedarf schwankt? Kein festes Kontingent nötig, du zahlst pro Video.",
        examples: ["Zeit sparen", "Regelmäßig Reels und Shorts", "Professionelle Außenwirkung", "Ohne eigenen Cutter"],
        button: "Preis berechnen",
      },
      {
        id: "creator", tab: "Für Creator",
        headline: "Videoschnitt für Creator: Mehr Zeit zum Filmen",
        text: "Du veröffentlichst regelmäßig auf YouTube, Instagram oder TikTok, aber der Schnitt kostet dich Zeit? Du filmst, wir schneiden Reels, Shorts und YouTube-Videos. Für Creator mit gewerblichem Kanal.",
        examples: ["Mehr Zeit zum Filmen", "Reels, Shorts und YouTube-Videos", "Untertitel und Vorschaubilder", "Ohne eigenen Cutter"],
        button: "Preis berechnen",
      },
    ],
  },
  flow: {
    title: "Ablauf",
    intro: "",
    steps: [
      { badge: "Schritt 1", title: "Du schickst Material", text: "Hochladen und kurz sagen, was du willst." },
      { badge: "Schritt 2", title: "Du bekommst den ersten Entwurf", text: "Nach {starterFirstDraftHours} Stunden." },
      { badge: "Schritt 3", title: "Du gibst Feedback, wir liefern final", text: "{correctionRounds} Korrekturschleife inklusive, danach die finale Lieferung nach vereinbarter Lieferzeit." },
    ],
  },
  services: {
    title: "Leistungen",
    intro: "Alles außer dem Dreh.",
    items: [
      { title: "Schnitt", text: "Reels, Shorts, TikTok und YouTube, fertig zum Veröffentlichen." },
      { title: "Untertitel", text: "Dein Video wirkt auch ohne Ton." },
      { title: "Animation und Motion Graphics", text: "Titel und Grafiken, die auffallen. Aufwendiges kostet extra." },
      { title: "Thumbnails", text: "Vorschaubilder zum Anklicken." },
      { title: "Veröffentlichung", text: "Wir laden für dich hoch, optional gegen Aufpreis." },
      { title: "Beratung", text: "Fahrplan per Chat, optional gegen Aufpreis." },
      { title: "Onboarding", text: "Du startest ohne Rätselraten." },
    ],
  },
  proof: {
    title: "Referenzen",
    intro: "",
    testimonialsTitle: "Kundenstimmen",
    emptyTestimonials: "",
  },
  reliability: {
    title: "Du weißt, wann es fertig ist",
    promise: "Die Frist startet, sobald dein Material komplett ist.",
    correction: "{correctionRounds} Korrekturschleife je Video ist inklusive. Du sammelst alle Änderungswünsche zu einem Entwurf und schickst sie gebündelt. Weitere Schleifen und größere Änderungen am Briefing kosten extra, den Preis nennen wir vorab.",
    includedTitle: "Lieferzeiten",
    included: [
      "Entwurf nach {starterFirstDraftHours} Stunden, fertig nach {starterTotalDays} Werktagen",
      "Größere Mengen: {standardHours} Stunden",
      "Express: {expressHours} Stunden",
      "Langvideos: {longDaysPer10Min} Werktage je 10 Minuten",
      "Nach Bedarf: 48 Stunden Entwurf bis {bedarfMax} Videos pro Abgabe, darüber melde dich bitte zwei Werktage vorher",
    ],
    extraTitle: "Was extra kostet",
    extra: ["Weitere Korrekturschleifen", "Express", "Aufwendige Animationen", "Gebärdensprache auf Anfrage"],
    note: "Netto, bei {einfachN} einfach geschnittenen Videos im Monat. Dazu kommt eine einmalige Einrichtung ab {einrichtungAb} Euro.",
  },
  faq: {
    title: "Fragen",
    items: [
      { id: "f1", enabled: true, q: "Wie schnell bekomme ich mein Video?", a: "Entwurf nach {starterFirstDraftHours} Stunden, fertig nach {starterTotalDays} Werktagen. Größere Mengen: {standardHours} Stunden. Express: {expressHours} Stunden gegen Aufpreis. Langvideos: {longDaysPer10Min} Werktage je 10 Minuten. Die Frist startet, wenn dein Material komplett da ist." },
      { id: "f2", enabled: true, q: "Wie viele Korrekturen sind dabei?", a: "{correctionRounds} Korrekturschleife je Video ist inklusive. Das heißt: Du sammelst alle Änderungswünsche zu einem Entwurf und schickst sie gebündelt. Weitere Schleifen und größere Änderungen am Briefing kosten extra, den Preis nennen wir vorab." },
      { id: "f3", enabled: true, q: "Was kostet das?", a: "Der Konfigurator zeigt dir sofort einen Richtwert. Den genauen Preis stimmen wir danach mit dir ab, per Chat oder Mail, ohne Videocall. Verbindlich ist unsere Bestätigung." },
      { id: "f4", enabled: true, q: "Gibt es eine Mindestabnahme?", a: "Monatsmenge: Du wählst die Menge pro Monat, die Menge für den nächsten Vertragsmonat passt du im Kundenbereich an. Nach Bedarf: mindestens {bedarfMin} Euro in Monaten mit Abgabe, sonst fällt nichts an." },
      { id: "f5", enabled: true, q: "Kann ich ein einzelnes Video bestellen?", a: "Ja, mit \"Nach Bedarf\" zahlst du pro Video. Für große Einzelprojekte nutzt du die individuelle Anfrage." },
      { id: "f6", enabled: true, q: "Muss ich selbst filmen?", a: "Ja, den Dreh machen wir nicht. Du bekommst eine Anleitung zum Selbstfilmen." },
      { id: "f7", enabled: true, q: "Welche Formate liefert ihr?", a: "Hochkant für Reels, Shorts und TikTok. Querformat für YouTube und Web." },
      { id: "f8", enabled: true, q: "Gibt es ein Probevideo?", a: "Ja, kostenlos. Ohne Zusammenarbeit darfst du es nicht nutzen." },
      { id: "f9", enabled: true, q: "Was passiert mit meinen Daten?", a: "Nur, was du im Formular angibst. Die Nutzung der Seite messen wir anonymisiert und ohne Cookies. Mehr in der Datenschutzerklärung." },
      { id: "f10", enabled: true, q: "Arbeitet ihr für Agenturen ohne euren Namen?", a: "Ja, als White Label." },
      { id: "f16", enabled: true, q: "Ist das eine Flatrate?", a: "Nein. Du wählst: fester Monatspreis für eine feste Menge, oder \"Nach Bedarf\" mit Preis pro Video." },
      { id: "f20", enabled: true, q: "Muss ich jeden Monat Videos abgeben?", a: "Nein. Mit \"Nach Bedarf\" gibst du Videos ab, wann du willst, und zahlst pro Video. Abgerechnet wird nur in Monaten mit Abgabe, mindestens {bedarfMin} Euro." },
      { id: "f17", enabled: true, q: "Schneidet ihr Reels, Shorts und YouTube-Videos?", a: "Ja, Reels, Shorts, TikTok-Videos und YouTube-Videos, hochkant oder im Querformat." },
      { id: "f18", enabled: true, q: "Was unterscheidet ON-Media von einem Freelancer?", a: "Du bekommst einen festen Ablauf statt Einzelabsprachen: Preis vorab, feste Lieferzeiten und einen Kundenbereich, in dem du den Status jedes Videos siehst." },
      { id: "f19", enabled: true, q: "Schneidet ihr auch für Creator?", a: "Ja. Du filmst, wir schneiden Reels, Shorts, TikTok-Videos und YouTube-Videos für deinen Kanal. Voraussetzung ist, dass du deinen Kanal gewerblich betreibst." },
      { id: "f11", enabled: true, q: "Was ist der Kundenbereich?", a: "Dein Login bei uns. Dort reichst du Videos per Link ein, siehst den Status und lädst fertige Videos herunter." },
      { id: "f12", enabled: true, q: "Muss ich den Kundenbereich nutzen?", a: "Ja, als Kunde arbeitest du darüber. So geht kein Material in Chats oder Mails verloren." },
      { id: "f13", enabled: true, q: "Wie bekomme ich meinen Zugang?", a: "Nach Vertragsabschluss legen wir dein Konto an. Du bekommst einen Link und wählst dein eigenes Passwort." },
      { id: "f14", enabled: true, q: "Wie reiche ich ein Video ein?", a: "Du fügst den Link zu deinem Material ein, zum Beispiel von Google Drive oder WeTransfer, und wählst Format und Wünsche." },
      { id: "f15", enabled: true, q: "Sind meine Daten im Kundenbereich sicher?", a: "Du siehst nur deine eigenen Videos und Dokumente. Der Zugang ist passwortgeschützt, Downloads laufen über kurzlebige Links." },
    ],
  },
  portal: {
    title: "Dein Kundenbereich",
    lead: "So geht kein Material in Chats und Mails verloren: Du reichst Videos ein, siehst den Status und lädst fertige Videos herunter.",
    steps: ["Link einreichen", "Status verfolgen", "Fertiges Video laden"],
    points: ["Paket und Preis im Blick", "Menge für den Folgemonat selbst anpassen", "Fertige Videos des Monats auf einen Blick", "Vertrag und Kündigung transparent"],
    button: "Zum Kundenlogin",
  },
  trial: {
    title: "Erst testen, dann entscheiden",
    lead: "Kostenlos und ohne Verpflichtung.",
    steps: ["Du schreibst uns kurz, worum es geht.", "Du schickst uns dein Material.", "Wir schneiden ein Probevideo, du beurteilst die Qualität."],
    button: "Probevideo anfragen",
  },
  pricing: {
    title: "Preise und Rahmen",
    lead: "Du planst deine Videos im Monat fest oder zahlst nur, was du abgibst. Keine Flatrate. Klare Preise, Zusatzkosten stimmen wir vorab mit dir ab.",
    facts: ["Der Preis pro Video ist netto und hängt von Art, Aufwand und Menge ab", "Der Preis hängt von der Videomenge ab", "Monatsmenge: im Kundenbereich änderbar. Nach Bedarf: du gibst ab, wann du willst."],
    tiers: [
      { title: "Einstieg", text: "Für kleinere Videomengen. Du testest die Zusammenarbeit mit wenigen Videos im Monat.", button: "Mit wenigen Videos starten" },
      { title: "Regelmäßig", text: "Für Unternehmen und Creator, die jeden Monat feste Videos veröffentlichen.", button: "Menge wählen" },
      { title: "Agentur-Kapazität", text: "Für Agenturen mit hoher Auftragslage. Größere Mengen, auf Wunsch als White Label.", button: "Kapazität berechnen" },
    ],
    note: "Der Konfigurator zeigt einen Richtwert, den genauen Preis stimmen wir danach mit dir ab. Aufwendige Animationen, Express, Veröffentlichung, Beratung und weitere Korrekturschleifen sind Zusatzoptionen und nicht im Grundpreis enthalten. Dazu kommt eine einmalige Einrichtung ab {einrichtungAb} Euro.",
  },
  cta: { title: "Preis berechnen", text: "Dauert eine Minute.", primary: "Preis berechnen", secondary: "Kostenloses Probevideo" },
  about: {
    title: "Über mich",
    logo: "/logo.png",
    name: "Oliver Naumann",
    role: "Video Cutter & Creative Director",
    blocks: [
      { title: "Aus Leidenschaft wurde Handwerk.", text: "Schon mit 13 Jahren habe ich meine ersten Videos gedreht und auf YouTube veröffentlicht. Was als Hobby begann, wurde schnell zum Beruf. Seit meinem 18. Lebensjahr arbeite ich professionell im Bereich Video und Content und unterstütze heute Unternehmen und Agenturen bei der Postproduktion." },
      { title: "Nicht nur ein Cutter. Dein Ansprechpartner.", text: "Mit ON-Media bekommst du nicht einfach einen einzelnen Cutter. Ich bin dein zentraler Ansprechpartner für den Videoschnitt und kümmere mich darum, dass deine Projekte zuverlässig umgesetzt werden." },
      { title: "Mehr Kapazität, wenn du sie brauchst.", text: "Egal ob einzelne Reels, regelmäßiger Social Media Content oder größere Video-Projekte: ON-Media kann deinen gesamten Schnittbedarf abdecken. Dabei hast du einen festen Ansprechpartner und kannst dich darauf verlassen, dass deine Projekte zuverlässig umgesetzt werden." },
    ],
    historyTitle: "Meine Historie",
    history: [
      { years: "2023-2026", text: "Vollzeit selbstständig" },
      { years: "2021-2023", text: "Selbstständig als Nebentätigkeit, Medien Studium" },
      { years: "2016-2021", text: "Video Entdecker aus Leidenschaft" },
    ],
  },
  references: [
    {
      ...ref("driftbrothers", "Red Bull Driftbrothers", "Red Bull Driftbrothers", "Motorsport", "2022", "Schnitt der Videos für YouTube, Instagram und TikTok: Event-Vlogs, Auto-Reviews, Werkstatt-Updates.", "https://www.youtube.com/@redbulldriftbrothers", ["YouTube", "Instagram", "TikTok"]),
      thumb: "/referenzen/driftbrothers.jpg",
      videoUrl: "https://www.youtube.com/watch?v=sYwknGcHOCA",
      videos: ["https://www.youtube.com/watch?v=Sw7_DmgZAwY", "https://www.youtube.com/watch?v=FBfQF6pxvo0"],
    },
    ref("maximumshine", "MaximumShine", "MaximumShine", "Fahrzeugaufbereitung", "2024", "Schnitt der YouTube Videos.", "https://www.youtube.com/@maximumshine", ["YouTube"]),
    ref("mrtogi", "MrTogi", "MrTogi", "Camping und Gadgets", "2022", "Postproduktion aller YouTube Videos.", "https://www.youtube.com/@MrTogi", ["YouTube"]),
    ref("carma", "Carma Consulting", "Carma Consulting", "Bewerbercoaching", "2026", "Schnitt für YouTube und Instagram.", "https://carma-consulting.com/", ["YouTube", "Instagram"]),
    ref("angeln", "Angeln mit Stil", "Angeln mit Stil", "Angeln", "", "", "", []),
    ref("leeni", "Leeni", "Leeni", "", "", "", "", []),
  ],
  testimonials: [],
  instagram: [1, 2, 3, 4, 5].map((n) => ({ id: `ig${n}`, name: `Kanal ${n}`, handle: "", url: "", image: "", note: "", published: true })),
  stats: [],
  legal: {
    agb: AGB_TEXT,
    impressum: [
      "## Angaben gemäß § 5 DDG",
      "Oliver Naumann (ON-Media)\nGödelitzer Weg 1\n04720 Döbeln",
      "## Kontakt",
      "Telefon: +49 (0) 1520 5490550\nE-Mail: info@onmedia-edit.de",
      "## Umsatzsteuer-ID",
      "Umsatzsteuer-Identifikationsnummer gemäß § 27 a UStG: DE343476467",
      "## Redaktionell verantwortlich",
      "Oliver Naumann, Gödelitzer Weg 1, 04720 Döbeln",
      "## Verbraucherstreitbeilegung",
      "Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
    ].join("\n\n"),
    datenschutz: [
      "Hinweis: Diese Fassung ist an die neue Technik angepasst, aber nicht rechtlich geprüft. Bitte vor dem Livegang prüfen lassen.",
      "## Verantwortlicher",
      "Oliver Naumann, Gödelitzer Weg 1, 04720 Döbeln\nTelefon: +49 (0) 1520 5490550\nE-Mail: info@onmedia-edit.de",
      "## Welche Daten wir verarbeiten",
      "Wenn du den Konfigurator oder die individuelle Anfrage nutzt, speichern wir deine Auswahl, deinen Namen, deine E-Mail-Adresse und freiwillig Firma, Telefon und Nachricht sowie den Zeitpunkt. Wir nutzen sie nur, um dir zu antworten (Art. 6 Abs. 1 lit. b und f DSGVO). Du stimmst im Formular ausdrücklich zu. Wir löschen Anfragen, wenn keine Zusammenarbeit entsteht, spätestens nach Ablauf gesetzlicher Fristen.",
      "## Hosting und Speicherung",
      "Die Webseite läuft bei Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA. Anfragen speichern wir in einer Datenbank von Neon, die über Vercel eingebunden ist. Für Mails an uns nutzen wir Resend. Mit den Anbietern bestehen Auftragsverarbeitungsverträge. Eine Übermittlung in die USA stützt sich auf Standardvertragsklauseln bzw. das EU-US Data Privacy Framework. Beim Aufruf verarbeitet der Hoster technisch notwendige Server-Logs (zum Beispiel IP-Adresse).",
      "## Reichweitenmessung",
      "Wir messen anonymisiert, wie unsere Webseite genutzt wird: aufgerufene Seite, Dauer der aktiven Nutzung, Scrolltiefe, Klicks auf Links und Buttons, gesehene Abschnitte, Herkunft (Referrer oder Werbelink), grobe Gerätekategorie (Handy, Tablet, Computer) und Land. Im Konfigurator protokollieren wir zusätzlich die gewählte Konfiguration und die erreichten Schritte, auch wenn keine Anfrage abgeschickt wird. Auf der Startseite messen wir außerdem, wie weit du scrollst, wie lange du bei einzelnen Abschnitten bleibst, welche Paketkarten und FAQ Fragen du dir ansiehst, an welcher Stelle du auf Buttons klickst, wie lange du an Feldern des Kontaktformulars bist und wie lang deine Eingabe ist (nie den Inhalt), ob du das Formular abbrichst, wie schnell die Seite bei dir lädt und ob Fehler auftreten. Dabei setzen wir keine Cookies und speichern nichts auf deinem Gerät. Deine IP-Adresse speichern wir nicht. Wir bilden daraus nur eine Kennung (Hash mit täglich wechselndem Salz), die sich nicht zurückrechnen lässt und nach einem Tag nicht mehr zuordenbar ist. Du kannst uns nicht darüber identifizieren und wir verknüpfen die Daten nicht mit deiner Anfrage. Rechtsgrundlage ist unser berechtigtes Interesse an der Verbesserung der Seite und der Erfolgskontrolle unserer Werbung (Art. 6 Abs. 1 lit. f DSGVO). Die Daten liegen in unserer Datenbank bei Neon und werden nach 14 Monaten gelöscht. Wenn dein Browser \"Do Not Track\" sendet, messen wir nicht. Du kannst der Messung jederzeit widersprechen (Art. 21 DSGVO), schreibe uns dafür eine Mail.",
      "## Werbemessung (Meta Pixel)",
      "Wenn du im Cookie Banner zustimmst, passieren zwei Dinge. Erstens speichern wir in deinem Browser (lokaler Speicher, kein Cookie) eine zufällige Kennung. So erkennen wir, ob du wiederkommst, wie viele Tage dein erster Besuch zurückliegt und über welchen Werbelink oder welche Seite du zuerst auf uns gekommen bist. Schickst du eine Anfrage ab, speichern wir diese Angaben (Besuchsnummer und erste Quelle) bei der Anfrage, damit wir sehen, welche Werbung funktioniert. Zweitens laden wir das Meta Pixel von Meta Platforms Ireland Limited, Merrion Road, Dublin 4, Irland. Dein Browser verbindet sich dann mit Meta, es wird ein Cookie (_fbp) gesetzt und Meta erhält Daten wie deine IP-Adresse, Browser, die aufgerufene Seite und das Absenden einer Anfrage. Wir nutzen das, um den Erfolg unserer Werbung auf Instagram und Facebook zu messen. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Ohne Zustimmung wird nichts davon geladen oder gespeichert. Du kannst die Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen: unter Cookies und lokale Speicherung auf dieser Seite. Dann löschen wir die Kennung in deinem Browser. Meta kann Daten auch in den USA verarbeiten. Mehr: https://www.facebook.com/privacy/policy",
      "## Schriftarten",
      "Schriftarten laden wir von unserem eigenen Server. Cookies und lokale Speicherung beschreiben wir weiter unten im Abschnitt Cookies und lokale Speicherung.",
      "## Kundenbereich",
      "Für den Kundenbereich speichern wir die Daten, die dein Vertrag braucht: Name, Firma, E-Mail-Adresse, Telefon, gebuchtes Paket, Vertragsbeginn, deine Einreichungen (Titel, Links zum Rohmaterial, Briefing, Referenzen, Wünsche), Hinweise zu fertigen Videos und die Zahl gelieferter Videos je Vertragsmonat. Dein Passwort speichern wir nur als Hash. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Wir speichern keine Videodateien, nur Links zu deinem Rohmaterial bei einem Anbieter deiner Wahl. Cutter, die für uns schneiden, sehen nur die Einreichungen und den Firmennamen, keine Kontaktdaten. Wir löschen deine Daten auf Wunsch und nach Ablauf gesetzlicher Aufbewahrungsfristen.",
      "## Eingebettete Videos (YouTube)",
      "Videos von YouTube laden wir erst, nachdem du auf \"Video laden\" geklickt hast (Zwei-Klick-Lösung). Erst dann verbindet sich dein Browser mit YouTube (Google Ireland Limited, Dublin) im erweiterten Datenschutzmodus. Dabei können Daten wie deine IP-Adresse übertragen werden. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).",
      "## Terminbuchung (Cal.com)",
      "Wenn du einen Termin bucht, werden Name, E-Mail, Wunschtermin und IP-Adresse an Cal.com, Inc., 2261 Market Street #4059, San Francisco, CA 94114, USA übermittelt (Art. 6 Abs. 1 lit. b und f DSGVO). Mehr: https://cal.com/privacy",
      "## Deine Rechte",
      "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 21 DSGVO). Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren, in Sachsen beim Sächsischen Datenschutzbeauftragten.",
      "## Verschlüsselung",
      "Die Seite nutzt SSL bzw. TLS-Verschlüsselung.",
    ].join("\n\n"),
  },
  seo: {
    home: { title: "Videoschnitt für Unternehmen, Agenturen und Creator | ON-Media", description: "Reels, Shorts und YouTube-Videos schneiden lassen: Du lieferst das Material, ON-Media liefert fertige Videos. Für Unternehmen, Agenturen und Creator. Preis vorab, kostenloses Probevideo.", image: "" },
    konfigurator: { title: "Videoschnitt-Preis berechnen | ON-Media", description: "Videomenge wählen und sofort einen Richtwert für Reels, Shorts und YouTube-Videos sehen. Netto, ohne Mindestpreis.", image: "" },
    individuell: { title: "Kostenloses Probevideo und individuelle Anfrage | ON-Media", description: "Probevideo kostenlos anfragen oder ein individuelles Angebot für große Projekte und Agenturen erhalten.", image: "" },
  },
  design: { defaultTheme: "dark" },
  media: [],
  labels: Object.fromEntries(LABEL_DEFS.map(([k, , , v]) => [k, v])),
  neu: {},
};

/**
 * Ergänzt Abschnitte, die es im Code gibt, aber in einer älteren gespeicherten Liste fehlen (zum Beispiel neu eingeführte).
 * Sie landen hinter dem Abschnitt, der im Standard davor steht. Gespeicherte Reihenfolge und Schalter bleiben unberührt.
 */
export function completeSections(stored: SiteConfig["sections"]): SiteConfig["sections"] {
  const out = [...stored];
  seedSite.sections.forEach((sec, i) => {
    if (out.some((x) => x.id === sec.id)) return;
    const at = out.findIndex((x) => x.id === seedSite.sections[i - 1]?.id);
    out.splice(at + 1, 0, { ...sec });
  });
  return out;
}

/** Hängt neue Seed-Fragen an, die in einer älteren gespeicherten FAQ fehlen. Gespeicherte Fragen bleiben unberührt. */
export function completeFaq(stored: Faq[]): Faq[] {
  return [...stored, ...seedSite.faq.items.filter((f) => !stored.some((x) => x.id === f.id))];
}

/** Füllt {platzhalter} in allen Texten (rekursiv) aus den zentralen Bedingungen. */
function fillDeep<T>(x: T, vars: Record<string, string | number>): T {
  if (typeof x === "string") return x.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) as T;
  if (Array.isArray(x)) return x.map((v) => fillDeep(v, vars)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fillDeep(v, vars)])) as T;
  return x;
}


/**
 * Öffentliche Fassung: nur Veröffentlichtes und Freigegebenes, Platzhalter gefüllt.
 * Kundenstimmen erscheinen nur mit Freigabe-Vermerk UND Veröffentlichen-Schalter.
 * Kennzahlen nur, wenn eingeblendet und mit Wert.
 */
export function publicSite(c: { site: SiteConfig; settings: { minMonthly: { value: number }; minTerm: { months: number } } }, now = new Date()): SiteConfig {
  const s = c.site;
  const day = (v: string) => (v ? new Date(v + "T00:00:00") : null);
  const b = s.promos.banner;
  const start = day(b.start), end = day(b.end);
  const bannerOn = b.enabled && !!b.text && (!start || now >= start) && (!end || now <= new Date(end.getTime() + 86400000));
  const pub: SiteConfig = {
    ...s,
    promos: { ...s.promos, banner: { ...b, enabled: bannerOn } },
    sections: completeSections(s.sections).filter((x) => x.enabled),
    references: s.references.filter((r) => r.published).map((r) => ({ ...r, videos: r.videos ?? [], images: r.images ?? [], client: r.anonymous ? "" : r.client })),
    instagram: (s.instagram ?? []).filter((c) => c.published),
    testimonials: s.testimonials.filter((t) => t.published && t.approvedBy.trim() && t.approvedOn.trim() && t.quote.trim()),
    stats: s.stats.filter((x) => x.enabled && x.value.trim()),
    faq: { ...s.faq, items: s.faq.items.filter((f) => f.enabled) },
    media: [],
  };
  return fillDeep(pub, { ...s.terms, minMonthly: c.settings.minMonthly.value, minTermMonths: c.settings.minTerm.months });
}
