import type { StoredRequest } from "./requests";

/**
 * Schnittstelle für später: Eine KI kann aus einer Anfrage einen Antwortvorschlag schreiben.
 * Jetzt ist das nur eine leere Schnittstelle. Es wird nichts gesendet und nichts berechnet.
 *
 * Später: Funktion füllen, zum Beispiel mit einem Aufruf an ein Sprachmodell. Das Ergebnis kann
 * als Entwurf im Admin Panel gespeichert werden (zum Beispiel unter dem Schlüssel "draft:<id>").
 */
export type ReplyDraft = { subject: string; body: string };

export interface RequestHooks {
  /** Wird nach dem Speichern einer Anfrage aufgerufen. Fehler hier dürfen die Anfrage nie verhindern. */
  onRequestCreated(request: StoredRequest): Promise<ReplyDraft | null>;
}

export const requestHooks: RequestHooks = {
  async onRequestCreated() {
    return null; // leer, bewusst
  },
};
