/**
 * Texte und feste Zahlen der neuen Seite unter /new. Bewusst im Code und nicht in der Datenbank:
 * Die bestehende Seite und ihre Texte im Admin bleiben unberührt.
 * Regeln: Du-Form, keine Gedankenstriche, kein "KI", keine Konfigurator- oder Rabatt-Wörter.
 */

export const CTA = "Jetzt Probevideo sichern";

export type Interest = "starter" | "pro" | "k10" | "k20" | "k30" | "longform" | "offen";
export type Who = "unternehmen" | "agentur" | "longform";

export const INTERESTS: { id: Interest; label: string; who: Who | "" }[] = [
  { id: "starter", label: "Starter (8 Videos pro Monat)", who: "unternehmen" },
  { id: "pro", label: "Pro (16 Videos pro Monat)", who: "unternehmen" },
  { id: "k10", label: "Kontingent 10 Videos", who: "agentur" },
  { id: "k20", label: "Kontingent 20 Videos", who: "agentur" },
  { id: "k30", label: "Kontingent 30 Videos", who: "agentur" },
  { id: "longform", label: "Longform (YouTube oder Podcast)", who: "longform" },
  { id: "offen", label: "Weiß ich noch nicht", who: "" },
];

export const WHO: { id: Who; label: string }[] = [
  { id: "unternehmen", label: "Unternehmen oder Selbstständig" },
  { id: "agentur", label: "Agentur oder Produktionsfirma" },
  { id: "longform", label: "YouTuber oder Podcaster" },
];

export const DOCK = [["start", "Start"], ["pakete", "Pakete"], ["probevideo", "Testen"], ["ablauf", "Ablauf"], ["referenzen", "Referenzen"], ["leistungen", "Leistungen"], ["kundenbereich", "Kundenbereich"], ["ueber-mich", "Über mich"], ["faq", "FAQ"]].map(([id, label]) => ({ id, label }));

export const N = {
  seo: {
    title: "Videoschnitt für Social Media, Reels und YouTube | ON-Media",
    description: "Du filmst, wir schneiden: Videoschnitt für Reels, Shorts und YouTube. Kostenloses Probevideo, Entwurf in 48 Stunden, monatlich kündbar. Pakete ab 299 € netto.",
  },
  cta: CTA,
  navPackages: "Pakete", navFlow: "Ablauf", navRefs: "Referenzen", navFaq: "FAQ", navPortal: "Kundenbereich", navServices: "Leistungen", navAbout: "Über mich",
  h1: "Deine Social Media Videos. Fertig geschnitten.",
  sub: "Du filmst mit dem Smartphone, wir übernehmen den Rest. Monatspakete ab 299 € für Unternehmen, Kontingente für Agenturen.",
  seePackages: "Pakete ansehen",
  benefits: ["Monatlich kündbar", "Fester Ansprechpartner", "Entwurf in 48 Stunden"],
  slogan: "Du filmst, wir schneiden.",
  teaserLabel: "Referenz",
  trial: {
    title: "Erst testen, dann entscheiden.",
    steps: [
      { t: "Rohmaterial schicken", x: "Du schickst uns Clips von deinem Smartphone." },
      { t: "Probevideo ansehen", x: "Wir schneiden dir ein Probevideo, kostenlos und unverbindlich." },
      { t: "Entscheiden", x: "Gefällt es dir, starten wir. Wenn nicht, bist du nichts schuldig." },
    ],
    note: "Eine Veröffentlichung des Probevideos ist erst nach Zusammenarbeit erlaubt.",
  },
  pk: {
    title: "Pakete",
    lead: "Alle Preise zzgl. MwSt.",
    tabs: { unternehmen: "Für Unternehmen", agentur: "Für Agenturen" },
    tabsAria: "Zielgruppe wählen",
    hint: "Mehr als 16 Videos oder Sonderwünsche? Schreib uns.",
    kontingent: "Kontingent heißt: Du kaufst Videos im Voraus und rufst sie ab, wann du sie brauchst. 12 Monate gültig, ohne Abnahmezwang.",
    biz: {
      title: "Für Unternehmen und Selbstständige",
      includes: ["Fester Ansprechpartner", "Ideen und Impulse für deine Clips", "Schnitt", "Untertitel", "Eine Korrekturschleife pro Video", "Entwurf in 48 Stunden", "Monatlich kündbar"],
      cards: [
        { id: "starter" as const, name: "Starter", videos: "8 Videos pro Monat", price: "299 €", rec: true },
        { id: "pro" as const, name: "Pro", videos: "16 Videos pro Monat", price: "529 €", rec: false },
      ],
      suffix: "pro Monat zzgl. MwSt.",
      recLabel: "Empfehlung",
    },
    agency: {
      title: "Für Agenturen und Produktionsfirmen",
      includes: ["12 Monate gültig", "Kein monatlicher Abnahmezwang", "White Label möglich", "Planbarer Einkaufspreis"],
      cards: [
        { id: "k10" as const, name: "10 Videos", price: "350 €" },
        { id: "k20" as const, name: "20 Videos", price: "650 €" },
        { id: "k30" as const, name: "30 Videos", price: "900 €" },
      ],
      suffix: "einmalig zzgl. MwSt.",
    },
  },
  flow: {
    title: "So läuft es ab",
    steps: [
      { t: "Probevideo anfordern", time: "Tag 0", x: "Du füllst das kurze Formular aus. Ich melde mich persönlich bei dir." },
      { t: "Material schicken", time: "Entwurf nach 48 Stunden", x: "Du schickst dein Material. Der Entwurf ist nach 48 Stunden da, fertig ist das Video nach 3 Werktagen." },
      { t: "Paket starten", time: "Wenn es passt", x: "Du wählst dein Paket, wir schneiden deine Videos jeden Monat." },
    ],
  },
  refs: { title: "Referenzen" },
  services: {
    title: "Leistungen",
    lead: "Alles außer dem Dreh.",
    items: [
      { t: "Schnitt", x: "Reels, Shorts, TikTok und YouTube, fertig zum Veröffentlichen.", extra: false },
      { t: "Untertitel", x: "Dein Video wirkt auch ohne Ton.", extra: false },
      { t: "Animation und Motion Graphics", x: "Titel und Grafiken, die auffallen.", extra: false },
      { t: "Thumbnails", x: "Vorschaubilder zum Anklicken.", extra: false },
      { t: "Veröffentlichung und Beratung", x: "Wir laden für dich hoch und beraten dich per Chat.", extra: true },
    ],
    extraLabel: "Optional gegen Aufpreis",
  },
  long: {
    title: "Du produzierst YouTube Videos oder einen Podcast?",
    text: "Der Aufwand richtet sich nach deinem Rohmaterial, deshalb gibt es dafür keinen festen Paketpreis. Ein Langvideo je 10 Minuten liefern wir in 2 Werktagen. Referenzen: MrTogi und Angeln mit Stil.",
    button: "Anfrage stellen",
  },
  times: {
    title: "Lieferzeiten",
    items: [
      { k: "Entwurf", v: "48 Stunden" },
      { k: "Fertig mit Korrektur", v: "3 Werktage" },
      { k: "Express", v: "24 Stunden gegen Aufpreis" },
      { k: "Korrekturschleife", v: "1 inklusive" },
    ],
    note: "Die Frist startet, wenn das Material vollständig ist.",
  },
  end: { title: "Teste es, bevor du dich entscheidest." },
  faq: {
    title: "Häufige Fragen",
    items: [
      { q: "Wie läuft das Probevideo ab?", a: "Du schickst Rohmaterial, ich schneide ein Probevideo, kostenlos und unverbindlich. Veröffentlicht wird erst nach Zusammenarbeit." },
      { q: "Was kostet es?", a: "Unternehmen: Starter 299 € oder Pro 529 € im Monat zzgl. MwSt., monatlich kündbar. Agenturen: Kontingente ab 350 €." },
      { q: "Was ist im Paket enthalten?", a: "Schnitt, Untertitel, Impulse zum Aufbau deiner Clips, ein fester Ansprechpartner, eine Korrekturschleife pro Video." },
      { q: "Muss ich selbst filmen?", a: "Ja, mit dem Smartphone. Auf Wunsch gibt es eine kurze Anleitung." },
      { q: "Wie schnell bekomme ich meine Videos?", a: "Entwurf nach 48 Stunden, fertig nach 3 Werktagen. Express in 24 Stunden gegen Aufpreis. Die Frist startet, wenn das Material vollständig ist." },
      { q: "Was ist, wenn ich einen Monat weniger Videos abgebe?", a: "Nicht genutzte Videos verfallen am Monatsende. Wir weisen dich aber rechtzeitig darauf hin." },
      { q: "Kann ich kündigen?", a: "Ja, Monatspakete sind monatlich kündbar." },
      { q: "Wie funktionieren die Kontingente für Agenturen?", a: "Du kaufst Videos im Voraus, sie sind 12 Monate gültig. Kein Abnahmezwang." },
      { q: "Kann ich in meinem Namen verkaufen?", a: "Ja, White Label ohne Nennung meines Namens ist möglich." },
      { q: "Wie sind die Preise so günstig?", a: "Kein Agentur Wasserkopf, keine teuren Büros, optimierte Schnitt Workflows und voller Fokus auf das Ergebnis." },
      { q: "Wie unterscheidet ihr euch von Freelancern und großen Agenturen?", a: "Fester Ablauf, Preis vorab, feste Lieferzeiten, Statusübersicht und ein fester Ansprechpartner, ohne die Kosten einer Full Service Agentur." },
      { q: "Für wen ist das?", a: "Unternehmen und Selbstständige, Agenturen, YouTuber und Podcaster (gewerblich)." },
      { q: "Was passiert mit meinen Daten?", a: process.env.NEXT_PUBLIC_META_PIXEL_ID ? "Das, was du im Formular angibst. Die Nutzung der Seite messen wir anonymisiert und ohne Cookies. Wenn du im Cookie Banner zustimmst, messen wir genauer (zum Beispiel, ob du wiederkommst) und nutzen das Meta Pixel für unsere Werbung. Mehr in der Datenschutzerklärung." : "Nur, was du im Formular angibst. Die Nutzung der Seite messen wir anonymisiert und ohne Cookies. Mehr in der Datenschutzerklärung." },
      { q: "Was ist der Kundenbereich?", a: "Dort reichst du Videos ein, siehst den Status und lädst fertige Videos herunter. Du siehst nur deine eigenen Videos und Dokumente. Der Zugang ist passwortgeschützt." },
    ],
  },
  form: {
    title: "Probevideo anfordern",
    lead: "Kostenlos und unverbindlich.",
    name: "Name", company: "Firma", mail: "Mail", phone: "Telefon", optional: "optional",
    who: "Ich bin", whoPick: "Bitte wählen",
    interest: "Interesse",
    link: "Link zu deinem Material oder Social Media Profil",
    message: "Nachricht",
    consent: "Ich habe die Datenschutzerklärung gelesen und bin einverstanden, dass ihr mich zur Anfrage kontaktiert.",
    privacy: "Datenschutzerklärung",
    submit: "Probevideo anfordern", sending: "Wird gesendet",
    waOr: "oder schneller", wa: "Direkt per WhatsApp anfragen",
    waGeneral: "Hallo, ich möchte ein kostenloses Probevideo von ON-Media anfragen.",
    waPaket: "Hallo, ich möchte ein kostenloses Probevideo von ON-Media anfragen und interessiere mich für: {paket}.",
    waName: "Mein Name: {name}.",
    close: "Schließen",
    okTitle: "Danke.",
    ok: "Ich melde mich persönlich bei dir, in der Regel innerhalb von 1 Werktag, spätestens nach 3 Werktagen.",
    error: "Das hat leider nicht geklappt. Bitte versuch es noch einmal oder schreib an info@onmedia-edit.de.",
    errName: "Bitte gib deinen Namen an.",
    errMail: "Bitte gib eine gültige Mailadresse an.",
    errConsent: "Bitte bestätige den Hinweis zum Datenschutz.",
  },
};

export type NType = typeof N;

/** Verständliche Gruppen- und Feldnamen für den Admin. */
export const GROUP_NAMES: Record<string, string> = {
  seo: "Suchmaschine (Titel und Beschreibung)", cta: "Hauptbutton", h1: "Hero", sub: "Hero", seePackages: "Hero", benefits: "Hero", slogan: "Hero", teaserLabel: "Hero",
  trial: "Erst testen, dann entscheiden", pk: "Pakete", flow: "Ablauf", refs: "Referenzen", services: "Leistungen", long: "Longform", times: "Lieferzeiten",
  end: "Abschluss", faq: "FAQ", form: "Kontaktformular",
  navPackages: "Navigation", navFlow: "Navigation", navRefs: "Navigation", navFaq: "Navigation", navPortal: "Navigation", navServices: "Navigation", navAbout: "Navigation",
};
const FIELD: Record<string, string> = { t: "Titel", x: "Text", q: "Frage", a: "Antwort", k: "Bezeichnung", v: "Wert", time: "Zeitangabe", name: "Name", videos: "Menge", price: "Preis", title: "Überschrift", lead: "Einleitung", note: "Hinweis", text: "Text", button: "Button", hint: "Hinweis unter den Karten", suffix: "Zusatz zum Preis" };

/** Alle bearbeitbaren Texte als [Pfad, Standardtext]. Technische Schlüssel (id) bleiben draußen. */
export function flattenTexts(o: unknown = N, path = ""): [string, string][] {
  if (typeof o === "string") return [[path, o]];
  if (Array.isArray(o)) return o.flatMap((v, i) => flattenTexts(v, path ? `${path}.${i}` : String(i)));
  if (o && typeof o === "object") return Object.entries(o).filter(([k]) => k !== "id").flatMap(([k, v]) => flattenTexts(v, path ? `${path}.${k}` : k));
  return [];
}

export const groupOf = (path: string) => GROUP_NAMES[path.split(".")[0]] ?? "Sonstiges";
export function fieldName(path: string): string {
  const parts = path.split(".");
  const last = parts[parts.length - 1];
  const idx = parts.findLast((x) => /^\d+$/.test(x));
  const base = FIELD[last] ?? last;
  return idx !== undefined && !/^\d+$/.test(last) ? `${Number(idx) + 1}. ${base}` : /^\d+$/.test(last) ? `${Number(last) + 1}. Eintrag` : base;
}

/** Standardtexte mit den im Admin gespeicherten Änderungen. Leere Änderungen gelten nicht, unbekannte Pfade werden ignoriert. */
export function mergeTexts(over?: Record<string, string>): NType {
  const out = JSON.parse(JSON.stringify(N)) as NType;
  for (const [path, val] of Object.entries(over ?? {})) {
    if (typeof val !== "string" || !val.trim()) continue;
    const ks = path.split(".");
    if (ks.includes("id")) continue;
    let cur: any = out;
    for (const k of ks.slice(0, -1)) cur = cur?.[k];
    const last = ks[ks.length - 1];
    if (cur && typeof cur[last] === "string") cur[last] = val;
  }
  return out;
}
