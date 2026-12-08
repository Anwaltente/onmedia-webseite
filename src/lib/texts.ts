/**
 * Alle Texte der neuen Startseite und des Konfigurators. Jeder Eintrag ist im Admin unter "Webseite" bearbeitbar
 * ([Schlüssel, Gruppe, Name im Admin, Standardtext]). Platzhalter: %perVideo% und %min%. Preise selbst stehen nie hier.
 */
export const TEXT_DEFS: [string, string, string, string][] = [
  // Startseite: Hero
  ["h_headline", "Startseite: Hero", "Überschrift (%perVideo% = Preis pro Video)", "Professioneller Videoschnitt ab %perVideo% € pro Video."],
  ["h_sub", "Startseite: Hero", "Unterzeile", "Du lieferst das Material, wir liefern fertige Videos. Ohne eigenen Cutter, mit Preis vorab und fester Lieferzeit. Für Creator und Agenturen mit regelmäßigem Content."],
  ["h_offer", "Startseite: Hero", "Erstmonatsrabatt, Hero und Konfigurator (%pct% = Prozent, %frist% = Frist)", "%pct% % Rabatt im ersten Monat, wenn du dich %frist% entscheidest."],
  ["h_offer_frist", "Startseite: Hero", "Frist für den Erstmonatsrabatt", "innerhalb von 14 Tagen nach dem Probevideo"],
  ["h_probe", "Startseite: Hero", "Hauptbutton", "Kostenloses Probevideo anfordern"],
  ["h_probeShort", "Startseite: Hero", "Kurzer Probevideo-Button (Leiste unten, Konfigurator)", "Gratis Probevideo"],
  ["h_price", "Startseite: Hero", "Zweitbutton und Leiste unten", "Preis berechnen"],
  ["h_norisk", "Startseite: Hero", "Hinweis unter den Buttons", "Kein Risiko für dich."],
  ["h_chip1", "Startseite: Hero", "Kennzeichen 1", "Preis vorab"], ["h_chip2", "Startseite: Hero", "Kennzeichen 2", "Entwurf nach 48 h"], ["h_chip3", "Startseite: Hero", "Kennzeichen 3", "Eine Korrektur inklusive"],
  ["h_mini1", "Startseite: Hero", "Mini-Ablauf 1", "Material schicken"], ["h_mini2", "Startseite: Hero", "Mini-Ablauf 2", "Entwurf in 48 h"], ["h_mini3", "Startseite: Hero", "Mini-Ablauf 3", "Fertig nach 3 Werktagen"],
  ["h_foot", "Startseite: Hero", "Fußnote", "Der Konfigurator zeigt einen Richtwert."],
  ["l_before", "Startseite: Vorher/Nachher", "Beschriftung links", "Rohmaterial"], ["l_after", "Startseite: Vorher/Nachher", "Beschriftung rechts", "Fertig geschnitten"],
  ["l_cap1", "Startseite: Vorher/Nachher", "Untertitel-Probe Teil 1", "Material schicken."], ["l_cap2", "Startseite: Vorher/Nachher", "Untertitel-Probe Teil 2 (orange)", "Video"], ["l_cap3", "Startseite: Vorher/Nachher", "Untertitel-Probe Teil 3", "bekommen."],
  // Beweisleiste
  ["p_client", "Startseite: Beweisleiste", "Kundenname", "Red Bull Driftbrothers"],
  ["p_line", "Startseite: Beweisleiste", "Satz zum Kunden", "Über 200.000 Follower und 1 Million Aufrufe jeden Monat"],
  ["p_logo1", "Startseite: Beweisleiste", "Kunde 1", "Driftbrothers"], ["p_logo2", "Startseite: Beweisleiste", "Kunde 2", "MaximumShine"], ["p_logo3", "Startseite: Beweisleiste", "Kunde 3", "MrTogi"], ["p_logo4", "Startseite: Beweisleiste", "Kunde 4", "Angeln mit Stil"],
  // Ablauf
  ["f_title", "Startseite: Ablauf", "Titel", "Ablauf"], ["f_lead", "Startseite: Ablauf", "Einleitung", "In drei Schritten vom Rohmaterial zum fertigen Video."],
  ["f_s1_title", "Startseite: Ablauf", "Schritt 1: Titel", "Material schicken"], ["f_s1_time", "Startseite: Ablauf", "Schritt 1: Zeit", "Tag 0"],
  ["f_s1_text", "Startseite: Ablauf", "Schritt 1: Text", "Du lädst dein Rohmaterial hoch oder schickst einen Link und schreibst kurz, was du dir wünschst."],
  ["f_s1_p1", "Startseite: Ablauf", "Schritt 1: Punkt 1", "Upload oder Link, wie es für dich passt"], ["f_s1_p2", "Startseite: Ablauf", "Schritt 1: Punkt 2", "Kurze Notiz zu Stil, Untertiteln und Musik"], ["f_s1_p3", "Startseite: Ablauf", "Schritt 1: Punkt 3", "Du musst nichts vorbereiten oder sortieren"],
  ["f_s2_title", "Startseite: Ablauf", "Schritt 2: Titel", "Entwurf in 48 h"], ["f_s2_time", "Startseite: Ablauf", "Schritt 2: Zeit", "nach 48 Stunden"],
  ["f_s2_text", "Startseite: Ablauf", "Schritt 2: Text", "Wir schneiden, setzen Untertitel und bereinigen den Ton. Du bekommst den ersten Entwurf und siehst, wie dein Video wirkt."],
  ["f_s2_p1", "Startseite: Ablauf", "Schritt 2: Punkt 1", "Schnitt, Untertitel und Ton aus einer Hand"], ["f_s2_p2", "Startseite: Ablauf", "Schritt 2: Punkt 2", "Entwurf zur Ansicht und für dein Feedback"], ["f_s2_p3", "Startseite: Ablauf", "Schritt 2: Punkt 3", "Du siehst früh, ob die Richtung stimmt"],
  ["f_s3_title", "Startseite: Ablauf", "Schritt 3: Titel", "Fertig nach 3 Werktagen"], ["f_s3_time", "Startseite: Ablauf", "Schritt 3: Zeit", "nach 3 Werktagen"],
  ["f_s3_text", "Startseite: Ablauf", "Schritt 3: Text", "Du sammelst deine Änderungswünsche und schickst sie gebündelt. Eine Korrektur ist inklusive, danach liefern wir das fertige Video."],
  ["f_s3_p1", "Startseite: Ablauf", "Schritt 3: Punkt 1", "Eine Korrekturschleife je Video inklusive"], ["f_s3_p2", "Startseite: Ablauf", "Schritt 3: Punkt 2", "Lieferung fertig zum Veröffentlichen"], ["f_s3_p3", "Startseite: Ablauf", "Schritt 3: Punkt 3", "Auf Wunsch laden wir auch hoch"],
  // Agentur-Kasten
  ["a_text", "Konfigurator: Agentur-Kasten", "Text", "Du bist Agentur und suchst feste Kapazität? Sprich kurz mit mir."], ["a_cal", "Konfigurator: Agentur-Kasten", "Button Gespräch", "15 Min Gespräch buchen"],
  ["a_wa", "Konfigurator: Agentur-Kasten", "Button WhatsApp", "Per WhatsApp schreiben"], ["a_or", "Konfigurator: Agentur-Kasten", "Zeile darunter", "Oder weiter mit dem Konfigurator"],
  // Konfigurator: Schritte
  ["k_who_t", "Konfigurator: Schritte", "Schritt 1: Titel", "Für wen schneiden wir?"], ["k_who_i", "Konfigurator: Schritte", "Schritt 1: Einleitung", "Eine kurze Frage vorweg, damit wir dir die richtigen Fragen stellen."],
  ["k_where_t", "Konfigurator: Schritte", "Schritt 2: Titel", "Was sollen wir schneiden?"], ["k_where_i", "Konfigurator: Schritte", "Schritt 2: Einleitung", "Wähle, ob du Kurzvideos, Langvideos oder beides brauchst. Danach richten sich die weiteren Fragen."],
  ["k_cut_t", "Konfigurator: Schritte", "Schritt 3: Titel", "Material und Wirkung"], ["k_cut_i", "Konfigurator: Schritte", "Schritt 3: Einleitung", "Hier legst du fest, wie dein Material aussieht und wie das Video wirken soll."],
  ["k_text_t", "Konfigurator: Schritte", "Schritt 4: Titel", "Text und Grafik"], ["k_text_i", "Konfigurator: Schritte", "Schritt 4: Einleitung", "Alles, was im Bild an Schrift und Grafik dazukommt."],
  
  
  ["k_delivery_t", "Konfigurator: Schritte", "Schritt 7: Titel", "Lieferung und Service"], ["k_delivery_i", "Konfigurator: Schritte", "Schritt 7: Einleitung", "Wie du dein Video bekommst und wie wir dich begleiten."],
  
  // Konfigurator: Fragen
  ["k_who_q", "Konfigurator: Fragen", "Für wen: Frage", "Für dich selbst oder für deine Kunden?"],
  ["k_self_t", "Konfigurator: Fragen", "Für mich selbst: Titel", "Für mich selbst"], ["k_self_i", "Konfigurator: Fragen", "Für mich selbst: Erklärung", "Für deinen eigenen Kanal, dein Unternehmen oder deine Marke."],
  ["k_cust_t", "Konfigurator: Fragen", "Für meine Kunden: Titel", "Für meine Kunden"], ["k_cust_i", "Konfigurator: Fragen", "Für meine Kunden: Erklärung", "Du bist Agentur oder Freelancer und gibst die Videos an deine Kunden weiter."],
  ["k_wl_t", "Konfigurator: Fragen", "White Label: Titel", "White Label"], ["k_wl_i", "Konfigurator: Fragen", "White Label: Satz", "Wir liefern unter deinem Namen, deine Kunden erfahren nichts von uns."],
  ["k_short_t", "Konfigurator: Fragen", "Kurzvideos: Titel", "Kurzvideos"], ["k_short_i", "Konfigurator: Fragen", "Kurzvideos: Erklärung", "Hochkant, bis etwa 1 Minute."],
  ["k_long_t", "Konfigurator: Fragen", "Langvideos: Titel", "Langvideos"], ["k_long_i", "Konfigurator: Fragen", "Langvideos: Erklärung", "Länger als eine Minute, zum Beispiel für YouTube, deine Webseite oder interne Schulungen."],
  ["k_bill_t", "Konfigurator: Nach Bedarf", "Frage Abrechnung", "Abrechnung"],
  ["k_bill_month", "Konfigurator: Nach Bedarf", "Auswahl Monatsmenge", "Monatsmenge"],
  ["k_bill_month_i", "Konfigurator: Nach Bedarf", "Erklärsatz Monatsmenge", "Du planst eine feste Menge im Monat. Das ist der günstigste Preis pro Video."],
  ["k_bill_need", "Konfigurator: Nach Bedarf", "Auswahl Nach Bedarf", "Nach Bedarf"],
  ["k_bill_need_i", "Konfigurator: Nach Bedarf", "Erklärsatz Nach Bedarf (%pct% = Aufschlag)", "Du gibst ab, wann du willst, und zahlst pro Video. Etwa %pct% Prozent mehr pro Video, dafür ohne festes Kontingent."],
  ["k_qty_t", "Konfigurator: Nach Bedarf", "Mengenfrage", "Wie viele Videos?"],
  ["k_qty_est", "Konfigurator: Nach Bedarf", "Hinweis Menge bei Nach Bedarf", "Die Menge ist nur eine Schätzung für die Beispielrechnung und verpflichtet zu nichts."],
  ["k_bedarf_ex", "Konfigurator: Nach Bedarf", "Beispielrechnung (%n% = Videos, %sum% = Euro)", "Bei %n% Videos: %sum% Euro im Monat"],
  ["k_bedarf_first", "Konfigurator: Nach Bedarf", "Erster Monat im Beispiel (%sum% = Euro)", "Erster Monat im Beispiel: %sum% Euro"],
  ["k_bedarf_rules", "Konfigurator: Nach Bedarf", "Regeln unter dem Preis (%min% = Mindestabrechnung, %max% = Obergrenze)", "Mindestens %min% Euro in Monaten mit Abgabe. 48 Stunden Entwurf gelten bis %max% Videos pro Abgabe."],
  ["k_bedarf_hint", "Konfigurator: Nach Bedarf", "Hinweis Vorlaufzeit (%max% = Obergrenze)", "Bei mehr als %max% Videos auf einmal melde dich bitte zwei Werktage vorher."],
  ["k_kind_q", "Konfigurator: Fragen", "Videoart: Frage", "Welche Videos brauchst du?"], ["k_kind_i", "Konfigurator: Fragen", "Videoart: Erklärung", "Du kannst Kurzvideos, Langvideos oder beides wählen."],
  ["k_kind_short_i", "Konfigurator: Fragen", "Kurzvideo: Erklärung", "Hochkant, bis etwa 1 Minute, zum Beispiel für Instagram oder TikTok."], ["k_kind_long_i", "Konfigurator: Fragen", "Langvideo: Erklärung", "Länger als eine Minute, zum Beispiel für YouTube, deine Webseite oder interne Schulungen."],
  ["k_pick2", "Konfigurator: Fragen", "Hinweis ohne Videoart", "Wähle Kurzvideo, Langvideo oder beides, dann geht es weiter."],
  ["k_pick", "Konfigurator: Fragen", "Hinweis ohne Plattform", "Wähle mindestens eine Plattform, dann geht es weiter."],
  ["k_qshort", "Konfigurator: Fragen", "Regler Kurzvideos", "Wie viele Kurzvideos pro Monat?"], ["k_qlong", "Konfigurator: Fragen", "Regler Langvideos Anzahl", "Wie viele Langvideos pro Monat?"], ["k_qlen", "Konfigurator: Fragen", "Regler Länge", "Wie lang ist ein Langvideo ungefähr?"],
  ["k_once", "Konfigurator: Fragen", "Hinweis Plattformen", "Ein Video zählt nur einmal, egal auf wie vielen Plattformen es läuft."],
  ["k_multi_q", "Konfigurator: Fragen", "Aufnahmen: Frage", "Wie viele Aufnahmen schickst du uns pro Video?"], ["k_multi_i", "Konfigurator: Fragen", "Aufnahmen: Erklärung", "Ein Gespräch oder Podcast mit mehreren Personen zählt auch als mehrere Aufnahmen."],
  ["k_one_t", "Konfigurator: Fragen", "Eine Aufnahme: Titel", "Eine Aufnahme"], ["k_one_i", "Konfigurator: Fragen", "Eine Aufnahme: Erklärung", "Zum Beispiel jemand spricht in die Kamera."],
  ["k_many_t", "Konfigurator: Fragen", "Mehrere Aufnahmen: Titel", "Mehrere Aufnahmen"], ["k_many_i", "Konfigurator: Fragen", "Mehrere Aufnahmen: Erklärung", "Mehrere Clips oder Kameras, die wir zusammensetzen."],
  ["k_eff_q", "Konfigurator: Fragen", "Wirkung: Frage", "Wie soll dein Video wirken?"],
  ["k_calm_t", "Konfigurator: Fragen", "Ruhig: Titel", "Ruhig und sachlich"], ["k_calm_i", "Konfigurator: Fragen", "Ruhig: Erklärung", "Sauber geschnitten, ohne viel Tempo."],
  ["k_dyn_t", "Konfigurator: Fragen", "Schnell: Titel", "Schnell und energiegeladen"], ["k_dyn_i", "Konfigurator: Fragen", "Schnell: Erklärung", "Schnelle Schnitte und Zooms, die das Tempo hochhalten."],
  ["k_story_t", "Konfigurator: Fragen", "Geschichte: Titel", "Er soll eine Geschichte erzählen"], ["k_story_i", "Konfigurator: Fragen", "Geschichte: Erklärung", "Schnitt mit Spannungsbogen, Tempo und Übergängen."],
  ["k_story_off", "Konfigurator: Fragen", "Geschichte: Hinweis ohne mehrere Aufnahmen", "Dafür brauchen wir mehrere Aufnahmen. Wähle oben „Mehrere Aufnahmen“."],
  ["k_sub_q", "Konfigurator: Fragen", "Untertitel: Frage", "Sollen Untertitel ins Video?"], ["k_sub_i", "Konfigurator: Fragen", "Untertitel: Erklärung", "Die meisten schauen Kurzvideos ohne Ton. Untertitel halten sie dran."],
  ["k_sub_none", "Konfigurator: Fragen", "Ohne Untertitel", "Ohne Untertitel"], ["k_sub_std_t", "Konfigurator: Fragen", "Untertitel Standard: Titel", "Standard"], ["k_sub_std_i", "Konfigurator: Fragen", "Untertitel Standard: Erklärung", "Sauberer Text in ruhiger Schrift."],
  ["k_sub_anim_t", "Konfigurator: Fragen", "Untertitel animiert: Titel", "Animiert"], ["k_sub_anim_i", "Konfigurator: Fragen", "Untertitel animiert: Erklärung", "Die Wörter leuchten einzeln auf, wie von Instagram und TikTok bekannt."],
  ["k_ov_q", "Konfigurator: Fragen", "Einblendungen: Frage", "Sollen Einblendungen ins Video?"], ["k_ov_i", "Konfigurator: Fragen", "Einblendungen: Erklärung", "Dazu gehören Namen und Funktion, dein Logo am Anfang oder Ende und Titel."],
  ["k_ov_none", "Konfigurator: Fragen", "Ohne Einblendungen", "Ohne Einblendungen"], ["k_ov_simple_t", "Konfigurator: Fragen", "Einblendungen einfach: Titel", "Einfach"], ["k_ov_simple_i", "Konfigurator: Fragen", "Einblendungen einfach: Erklärung", "Schlicht eingeblendet."],
  ["k_ov_anim_t", "Konfigurator: Fragen", "Einblendungen animiert: Titel", "Animiert"], ["k_ov_anim_i", "Konfigurator: Fragen", "Einblendungen animiert: Erklärung", "Bewegt und passend zu deiner Marke."],
  
  
  
  ["k_color_q", "Konfigurator: Fragen", "Color: Frage", "Soll die Farbe angepasst werden?"], ["k_color_qi", "Konfigurator: Fragen", "Color: Kurzbeschreibung", "Helligkeit und Farben werden angeglichen, damit alle Videos einen einheitlichen Look haben."],
  ["k_color_t", "Konfigurator: Fragen", "Color: Titel", "Color Correction oder Color Grading"], ["k_color_i", "Konfigurator: Fragen", "Color: Erklärung", "Wir gleichen Helligkeit und Farben an und geben dem Video einen einheitlichen Look."],
  ["k_thumb_q", "Konfigurator: Fragen", "Thumbnail: Frage", "Soll es ein Thumbnail geben?"], ["k_thumb_i", "Konfigurator: Fragen", "Thumbnail: Erklärung", "Das Thumbnail ist das Bild, bevor jemand dein Video antippt. Pro Langvideo kannst du 1, 2 oder 3 wählen."],
  ["k_thumb_none", "Konfigurator: Fragen", "Thumbnail: Keins", "Keins"],
  ["k_pub_i", "Konfigurator: Fragen", "Veröffentlichung: Erklärung", "Wir laden dein Video hoch, mit Titel und Text. Der Preis gilt je Video, egal auf wie vielen Plattformen."],
  ["k_clips_t", "Konfigurator: Fragen", "Kurzclips: Frage", "Sollen wir aus deinem Video zusätzlich kurze Ausschnitte für Instagram oder TikTok machen?"], ["k_clips_i", "Konfigurator: Fragen", "Kurzclips: Erklärung", "Wir schneiden die stärksten Momente als kurze Hochkant-Clips heraus. Ab 10 Euro pro Video, die genaue Anzahl klären wir im Gespräch."],
  ["k_exp_i", "Konfigurator: Fragen", "Express: Erklärung", "Wir ziehen dein Video vor. Der Aufschlag gilt nur auf den Grundpreis."],
  
  
  // Danke-Seite nach dem Probevideo
  ["d_next", "Danke-Seite", "Nächster Schritt: Überschrift", "Dein nächster Schritt"],
  ["d_text", "Danke-Seite", "Nächster Schritt: Text (%frist% = Lieferfrist)", "Schick uns 1 bis 3 Clips als Link oder per WhatsApp. Dein Probevideo bekommst du %frist%."],
  ["d_wa", "Danke-Seite", "Button WhatsApp", "Per WhatsApp schicken"], ["d_home", "Danke-Seite", "Link zur Startseite", "Zur Startseite"],
  // Konfigurator: Preisanzeige und Ergebnis
  ["k_dabei", "Konfigurator: Ergebnis", "Gewählte Antwort", "dabei"], ["k_free", "Konfigurator: Ergebnis", "Kein Unterschied im Preis", "ohne Aufpreis"],
  ["k_wait", "Konfigurator: Ergebnis", "Preis wird berechnet", "Einen Moment, wir rechnen …"], ["k_first", "Konfigurator: Ergebnis", "Hinweis ohne Auswahl", "Wähle zuerst, ob du Kurzvideos, Langvideos oder beides brauchst."],
  ["k_sentence", "Konfigurator: Ergebnis", "Satz unter dem Preis", "Unverbindlich. Du bekommst zuerst ein kostenloses Probevideo."],
  ["k_wl_price", "Konfigurator: Ergebnis", "Hinweis bei White Label", "Richtpreis. Für Agenturen machen wir ein individuelles Angebot, lass uns kurz sprechen."],
  ["k_pub2_t", "Konfigurator: Fragen", "Hochladeservice: Titel", "Hochladeservice"], ["k_pub2_i", "Konfigurator: Fragen", "Hochladeservice: Erklärung", "Wir laden dein Video hoch, mit Titel und Text. Der Preis gilt je Video, egal auf wie vielen Plattformen."],
  ["k_exp2_t", "Konfigurator: Fragen", "Express: Titel", "24H Express Lieferung"], ["k_exp2_i", "Konfigurator: Fragen", "Express: Erklärung", "Wir ziehen dein Video vor. Der Aufschlag gilt nur auf den Grundpreis."],
  ["k_cons2_t", "Konfigurator: Fragen", "Monatliche Beratung: Titel", "Monatliche Beratung"], ["k_cons2_i", "Konfigurator: Fragen", "Monatliche Beratung: Erklärung", "Wir beraten dich regelmäßig, welche Videos und Themen bei dir funktionieren. Pauschal pro Monat, nicht pro Video."],
  ["k_result2_t", "Konfigurator: Ergebnis", "Überschrift", "Dein Richtwert pro Video"],
  ["k_save_btn", "Konfigurator: Ergebnis", "Button Konfiguration speichern", "Konfiguration speichern"],
  ["k_save_bar", "Konfigurator: Ergebnis", "Button in der Leiste unten", "Speichern"],
  ["k_save_line", "Konfigurator: Ergebnis", "Zeile unter dem Button", "Konfiguration speichern und zusenden"],
  ["k_save_mail", "Konfigurator: Ergebnis", "Feld E-Mail", "Deine E-Mail"], ["k_save_name", "Konfigurator: Ergebnis", "Feld Name", "Dein Name (optional)"],
  ["k_save_probe", "Konfigurator: Ergebnis", "Haken Probevideo", "Ich möchte dazu ein kostenloses Probevideo."],
  ["k_save_privacy", "Konfigurator: Ergebnis", "Link Datenschutz", "Datenschutzerklärung"],
  ["k_wa2_btn", "Konfigurator: Ergebnis", "Button WhatsApp", "Per WhatsApp schreiben"],
  ["k_wa2_intro", "Konfigurator: Ergebnis", "WhatsApp-Text Anfang", "Hallo, ich komme von onmedia-edit.de. Meine Konfiguration:"],
  ["k_personal_t", "Konfigurator: Ergebnis", "Persönliches Angebot: Titel", "Persönliches Angebot"],
  ["k_personal_i", "Konfigurator: Ergebnis", "Persönliches Angebot: Text", "Bei dieser Menge sprechen wir kurz miteinander und machen dir ein Angebot, das zu dir passt."],
  ["k_personal_btn", "Konfigurator: Ergebnis", "Persönliches Angebot: Button", "15 Min Gespräch buchen"],
  ["footInstagram", "Footer", "Link Instagram", "ON Media auf Instagram"],
  ["d2_price", "Danke-Seite", "Preiszeile (%sum% = Preis pro Video)", "Dein Richtwert: %sum%, netto."],
  ["d2_title", "Danke-Seite", "Überschrift nach dem Speichern", "Deine Konfiguration ist unterwegs."],
  ["d2_text", "Danke-Seite", "Text nach dem Speichern", "Wir haben sie dir per Mail geschickt. Schau auch im Spam-Ordner nach, falls nichts ankommt."],
  ["k_probe_btn", "Konfigurator: Ergebnis", "Button Probevideo", "Kostenloses Probevideo anfordern"], ["k_direct", "Konfigurator: Ergebnis", "Button Direkt anfragen", "Direkt anfragen"],
  ["k_call", "Konfigurator: Ergebnis", "Button Gespräch", "15 Min Gespräch"], ["k_wa", "Konfigurator: Ergebnis", "Button WhatsApp", "WhatsApp"],
];
export const TEXT_DEFAULTS: Record<string, string> = Object.fromEntries(TEXT_DEFS.map(([k, , , v]) => [k, v]));

/** Text aus den Beschriftungen (im Admin geändert) oder Standard. %perVideo% und %min% werden ersetzt. */
export const tx = (L: Record<string, string> | undefined, key: string, vars?: Record<string, string | number>): string => {
  let s = L?.[key] ?? TEXT_DEFAULTS[key] ?? "";
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`%${k}%`, String(v));
  return s;
};
/** Nur die Texte des Konfigurators für den Browser. */
export const configuratorTexts = (L: Record<string, string>): Record<string, string> =>
  Object.fromEntries(TEXT_DEFS.filter(([k]) => /^(k_|a_|h_probeShort)/.test(k)).map(([k]) => [k, L[k] ?? TEXT_DEFAULTS[k]]));
