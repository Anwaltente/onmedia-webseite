import { cookies } from "next/headers";
import { isBot, record, visitorId } from "./analytics";

/** Gemeinsame Regeln für jede Messung auf dem Server: nicht in Vorschau-Versionen, nicht für Roboter, nicht für den Admin. */
export async function trackServer(req: Request, body: unknown): Promise<void> {
  const ua = req.headers.get("user-agent") ?? "";
  if (process.env.VERCEL_ENV === "preview" || isBot(ua) || (await cookies()).has("om_admin")) return;
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim();
  await record(body, visitorId(ip, ua), req.headers.get("x-vercel-ip-country") ?? "", req.headers.get("host") ?? "");
}
