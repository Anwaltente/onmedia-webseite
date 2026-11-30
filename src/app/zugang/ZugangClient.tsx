"use client";
import { SetPassword } from "@/components/portal/Staff";

export default function ZugangClient({ L, token }: { L: Record<string, string>; token: string }) {
  return <SetPassword title={L.pPwTitle} text="Lege dein Passwort fest. Der Link gilt nur einmal." endpoint="/api/portal/reset" body={{ token }} L={L} done={(to) => { window.location.href = to ?? "/kunde"; }} />;
}
