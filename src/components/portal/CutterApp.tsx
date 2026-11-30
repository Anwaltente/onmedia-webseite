"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RoleLogin, SetPassword, StaffBoard, logoutCutter } from "./Staff";

export default function CutterApp({ L, authed }: { L: Record<string, string>; authed: boolean }) {
  const router = useRouter();
  const [mustChange, setMustChange] = useState<boolean | null>(null);
  useEffect(() => { if (authed) fetch("/api/cutter/board").then((r) => r.json()).then((d) => setMustChange(Boolean(d.me?.mustChange))).catch(() => setMustChange(false)); }, [authed]);
  if (!authed) return <RoleLogin title="Cutter Bereich" intro="Melde dich an, um die Warteschlange zu bearbeiten." endpoint="/api/cutter/login" L={L} />;
  if (mustChange) return <SetPassword title={L.pPwTitle} text="Lege jetzt dein eigenes Passwort fest." endpoint="/api/cutter/password" L={L} done={() => setMustChange(false)} />;
  return (
    <>
      <div className="pt-videos-bar" style={{ justifyContent: "flex-end", marginBottom: 12 }}>
        <button className="btn ghost small" onClick={async () => { await logoutCutter(); router.refresh(); }}>{L.pLogout}</button>
      </div>
      <StaffBoard L={L} mode="cutter" loadUrl="/api/cutter/board" patchBase="/api/cutter/videos" />
    </>
  );
}
