import { CalendarDays } from "lucide-react";
import { IconDisc, MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { Badge } from "@/components/ui/badge";
import { listAnnouncements, listEvents } from "@/lib/data/activities";
import { getMobileMember } from "@/lib/data/member";
import { formatDay } from "@/lib/format";

export default async function MobileAnnouncementsPage() {
  const { masjid } = await getMobileMember();
  const [announcements, events] = await Promise.all([
    listAnnouncements(masjid.id),
    listEvents(masjid.id, { upcoming: true }),
  ]);

  return (
    <MobileShell title="Notices and events">
      {announcements.length === 0 && (
        <MobileCard>
          <p className="text-sm text-slate-600">No notices from the masjid yet.</p>
        </MobileCard>
      )}
      {announcements.map((a) => (
        <MobileCard key={a.id}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold leading-snug text-slate-900">{a.title}</h2>
            {a.priority !== "normal" && (
              <Badge
                variant={a.priority === "emergency" ? "danger" : "warning"}
                className="shrink-0 capitalize"
              >
                {a.priority}
              </Badge>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{a.body}</p>
          <p className="mt-2 text-xs text-slate-600">{formatDay(a.published_at)}</p>
        </MobileCard>
      ))}

      <h2 id="events" className="scroll-mt-4 pt-1 font-bold text-slate-900">
        Upcoming events
      </h2>
      {events.length === 0 && (
        <MobileCard>
          <p className="text-sm text-slate-600">No events planned yet.</p>
        </MobileCard>
      )}
      {events.map((e) => (
        <MobileCard key={e.id} className="flex items-start gap-3">
          <IconDisc>
            <CalendarDays className="h-5 w-5" />
          </IconDisc>
          <div className="min-w-0">
            <h3 className="font-semibold leading-snug text-slate-900">{e.title}</h3>
            <p className="mt-1 text-sm text-slate-700">
              {formatDay(e.date)}, {e.time}
            </p>
            <p className="text-sm text-slate-600">{e.venue}</p>
          </div>
        </MobileCard>
      ))}
    </MobileShell>
  );
}
