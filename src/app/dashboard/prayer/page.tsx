import { AdminShell } from "@/components/layout/admin-shell";
import { PrayerEventsManager } from "@/components/phase3/prayer-events-manager";
import { requireSection } from "@/lib/auth/guard";
import { getPrayerSchedule, listEvents } from "@/lib/data/activities";

export default async function PrayerPage() {
  const ctx = await requireSection("/dashboard/prayer");
  const [schedule, events] = await Promise.all([
    getPrayerSchedule(ctx.masjidId),
    listEvents(ctx.masjidId),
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
                Prayer &amp; events
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Manage daily prayer timings, Jumu&apos;ah schedule, Imam &amp; Muazzin details, and upcoming events.
            </p>
          </div>
        </div>

        {!schedule.isSet && (
          <p className="rounded-lg bg-gold-100 px-4 py-3 text-sm text-brand-900">
            Members can&apos;t see prayer times yet. The times below are only examples: correct
            them, then save.
          </p>
        )}

        <PrayerEventsManager initialSchedule={schedule} events={events} />
      </div>
    </AdminShell>
  );
}
