import { AdminShell } from "@/components/layout/admin-shell";
import { AnnouncementsManager } from "@/components/phase3/announcements-manager";
import { BulkWhatsappButton } from "@/components/whatsapp/bulk-whatsapp-modal";
import { Badge } from "@/components/ui/badge";
import { requireSection } from "@/lib/auth/guard";
import { listAnnouncements, listEvents } from "@/lib/data/activities";
import { getFinance } from "@/lib/data/finance";

export default async function CommunicationPage() {
  const ctx = await requireSection("/dashboard/communication");
  const [announcements, events, finance] = await Promise.all([
    listAnnouncements(ctx.masjidId),
    listEvents(ctx.masjidId, { upcoming: true }),
    getFinance(ctx),
  ]);

  return (
    <AdminShell
      masjidName={ctx.masjidName}
      masjidCode={ctx.masjidCode}
      userRoleLabel={ctx.userRoleLabel}
      userName={ctx.userName}
      isPlatformAdmin={ctx.isPlatformAdmin}
      permissions={ctx.permissions}
      masjidOptions={ctx.masjidOptions}
      supabaseConfigured={ctx.configured}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
                Announcements
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Masjid circulars, emergency alerts, and multi-channel community updates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ctx.permissions.includes("finance.access") &&
              ctx.permissions.includes("households.manage") && <BulkWhatsappButton
              label="Bulk WhatsApp to All Members"
              variant="default"
              masjidName={ctx.masjidName}
              fundName={finance.mainFund.name}
              monthLabel={finance.monthLabel}
              defaultAudience="all"
              defaultPreset="event"
              recipients={finance.monthlyContributions.map((c) => ({
                id: c.id,
                contributionId: c.id,
                name: c.head_of_family,
                householdCode: c.household_code,
                phone: c.phone,
                status: c.status,
                amountInr: c.amount_inr,
                monthLabel: c.month_label,
              }))}
              events={events.map((e) => ({
                id: e.id,
                title: e.title,
                date: e.date,
                time: e.time,
                venue: e.venue,
                description: e.description,
              }))}
            />}
            <Badge variant="gold">{announcements.length} Active Notice(s)</Badge>
          </div>
        </div>

        <AnnouncementsManager announcements={announcements} />
      </div>
    </AdminShell>
  );
}
