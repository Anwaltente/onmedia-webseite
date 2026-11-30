import { SitePage } from "@/components/site/SiteChrome";
import { PortalDashboard, PortalLogin, PortalPassword } from "@/components/portal/Portal";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";
import { publicConfig } from "@/lib/sanitize";
import { computeQuote, normalizeSelection, toPublicQuote } from "@/lib/pricing";
import { earliestCancel, canCancel, view } from "@/lib/customers";
import { dayBefore, nextPeriodStart, periodStart } from "@/lib/contract-dates";
import { currentCustomer } from "@/lib/portal-auth";
import type { Selection } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kundenbereich | ON-Media", robots: { index: false, follow: false } };

export default async function Kundenbereich() {
  const cfg = await getPublished();
  const site = publicSite(cfg);
  const L = site.labels;
  const c = await currentCustomer();

  if (!c) return <SitePage site={site} wide><PortalLogin L={L} /></SitePage>;
  if (c.mustChange) return <SitePage site={site} wide><PortalPassword L={L} /></SitePage>;

  const quoteOf = (s: Selection) => { const sel = normalizeSelection(cfg, s); return { sel, quote: toPublicQuote(cfg, computeQuote(cfg, sel)) }; };
  const now = quoteOf(c.selection);
  const nx = c.nextSelection && c.nextFrom ? { ...quoteOf(c.nextSelection), from: c.nextFrom } : null;
  return (
    <SitePage site={site} wide>
      <PortalDashboard
        L={L} cfg={publicConfig(cfg)} customer={view(c)} period={{ key: periodStart(c.startDate), start: periodStart(c.startDate), end: dayBefore(nextPeriodStart(c.startDate)), next: nextPeriodStart(c.startDate) }} earliest={earliestCancel(c)} mayCancel={canCancel(c)}
        plan={now.quote} planSel={now.sel} next={nx}
      />
    </SitePage>
  );
}
