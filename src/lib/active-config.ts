import { getDraft, getPublished } from "./config-store";
import { isAdmin } from "./auth";
import type { Config } from "./types";

/** Besucher sehen immer die veröffentlichte Fassung. Nur mit Admin-Sitzung gibt es die Vorschau des Entwurfs. */
export async function activeConfig(preview: boolean): Promise<{ config: Config; isPreview: boolean }> {
  if (preview && (await isAdmin())) return { config: await getDraft(), isPreview: true };
  return { config: await getPublished(), isPreview: false };
}
