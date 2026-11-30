import { notFound } from "next/navigation";
import AdminApp from "@/components/AdminApp";
import { adminEnabled, isAdmin, passwordConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin, ON-Media Konfigurator", robots: { index: false, follow: false } };

export default async function AdminPage() {
  // Feature Schalter: ADMIN_ENABLED=false blendet das Panel komplett aus. Der Konfigurator läuft weiter.
  if (!adminEnabled()) notFound();
  return <AdminApp authed={await isAdmin()} configured={passwordConfigured()} />;
}
