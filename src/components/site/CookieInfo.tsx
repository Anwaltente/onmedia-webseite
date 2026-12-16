import { ConsentReopen } from "@/components/site/MetaPixel";
/**
 * Cookies und lokale Speicherung, genau so wie die Seite sie wirklich setzt. Der Text kommt aus dem Code und nicht aus dem Admin,
 * damit er immer zur Technik passt. Wer später Statistik, Werbung oder weitere Einbettungen einbaut, muss diese Liste ergänzen
 * und dann eine Einwilligung (Cookie Banner) einholen.
 */
const PIXEL = !!process.env.NEXT_PUBLIC_META_PIXEL_ID;
const ROWS: { name: string; what: string; time: string; when: string }[] = [
  { name: "om_kunde", what: "Hält dich im Kundenbereich angemeldet.", time: "24 Stunden", when: "Nur nach deiner Anmeldung im Kundenbereich." },
  { name: "om_cutter", what: "Hält Cutter im Cutter Bereich angemeldet.", time: "24 Stunden", when: "Nur nach der Anmeldung eines Cutters." },
  { name: "om_admin", what: "Hält uns im Admin Bereich angemeldet.", time: "8 Stunden", when: "Nur nach der Anmeldung im Admin Bereich." },
  ...(PIXEL ? [{ name: "_fbp (Meta)", what: "Meta Pixel: misst, ob Besucher über unsere Werbung auf Instagram oder Facebook auf die Seite kommen.", time: "bis zu 3 Monate", when: "Nur, wenn du dem Cookie Banner zustimmst." }] : []),
  ...(PIXEL ? [{ name: "om-consent-v2, om-vx (lokaler Speicher, kein Cookie)", what: "Merkt sich deine Wahl im Cookie Banner. Mit deiner Zustimmung außerdem eine zufällige Kennung, Besuchsnummer und den ersten Kontakt (Werbelink oder Seite), damit wir wiedererkennen, ob du wiederkommst.", time: "bis du sie löschst oder widerrufst", when: "Die Wahl immer, die Kennung nur nach Zustimmung." }] : []),
  { name: "om-theme2 (lokaler Speicher, kein Cookie)", what: "Merkt sich, ob du die helle oder dunkle Ansicht gewählt hast.", time: "bis du ihn löschst", when: "Nur, wenn du die Ansicht selbst umschaltest." },
];

export default function CookieInfo() {
  return (
    <section id="cookies" aria-labelledby="cookies-h">
      <h2 id="cookies-h">Cookies und lokale Speicherung</h2>
      <p>{PIXEL ? "Cookies für Werbemessung setzen wir nur, wenn du im Cookie Banner zustimmst. Ohne deine Zustimmung gibt es nur die folgenden technisch notwendigen Einträge." : "Wir setzen keine Cookies für Statistik, Werbung oder Tracking. Deshalb gibt es auf dieser Seite keinen Cookie Banner, den du bestätigen musst. Es gibt nur die folgenden technisch notwendigen Einträge."} Sie sind für die Anmeldung beziehungsweise für eine Einstellung nötig, die du selbst vornimmst (Art. 6 Abs. 1 lit. f DSGVO, § 25 Abs. 2 TDDDG). Die Anmelde Cookies sind nur für den Server lesbar (HttpOnly), werden nur über eine verschlüsselte Verbindung gesendet (Secure) und nicht an andere Seiten weitergegeben (SameSite Strict).</p>
      <div className="cookie-table" role="table" aria-label="Cookies und lokale Speicherung">
        <div role="row" className="cookie-head"><span role="columnheader">Name</span><span role="columnheader">Zweck</span><span role="columnheader">Dauer</span><span role="columnheader">Wann</span></div>
        {ROWS.map((r) => (
          <div role="row" key={r.name}><span role="cell"><code>{r.name}</code></span><span role="cell">{r.what}</span><span role="cell">{r.time}</span><span role="cell">{r.when}</span></div>
        ))}
      </div>
      {PIXEL && <><p>Mit deiner Zustimmung laden wir das Meta Pixel (Meta Platforms Ireland Limited, Dublin). Dein Browser verbindet sich dann mit Meta und Meta kann Daten wie deine IP-Adresse, deinen Browser und die aufgerufene Seite erhalten. Wir nutzen es, um den Erfolg unserer Werbung auf Instagram und Facebook zu messen. Die Zustimmung kannst du jederzeit widerrufen.</p><ConsentReopen /></>}
      <p>Wir messen anonymisiert, wie die Seite genutzt wird, ohne Cookies und ohne etwas auf deinem Gerät zu speichern. Details stehen in der Datenschutzerklärung im Abschnitt Reichweitenmessung. Wenn dein Browser "Do Not Track" sendet, messen wir nicht.</p>
      <p>Videos von YouTube oder Vimeo laden erst, nachdem du auf "Video laden" geklickt hast. Mit diesem Klick willigst du ein, dass dein Browser sich mit dem Anbieter verbindet. Der Anbieter kann dabei selbst Cookies setzen und Daten wie deine IP-Adresse erhalten. Ohne Klick findet keine Verbindung statt, auch die Vorschaubilder liefern wir von unserem eigenen Server aus.</p>
      <p>Du kannst Cookies und den lokalen Speicher jederzeit in den Einstellungen deines Browsers löschen. Danach musst du dich neu anmelden und die Ansicht neu wählen.</p>
    </section>
  );
}
