import Link from "next/link";
import {
  Bell,
  CalendarDays,
  Clock,
  HandCoins,
  IdCard,
  Landmark,
  MessageCircle,
  ReceiptIndianRupee,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { MasjidBanner } from "@/components/mobile/masjid-banner";
import { IconDisc, MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { NextPrayerCard } from "@/components/mobile/next-prayer-card";
import { getPrayerSchedule, listAnnouncements, listEvents } from "@/lib/data/activities";
import { listFamilyResults } from "@/lib/data/madrasa";
import { getMobileMember } from "@/lib/data/member";
import { formatDay, formatMonth, initials } from "@/lib/format";
import { resultTotal } from "@/lib/madrasa";
import { buildCustomWhatsappUrl } from "@/lib/whatsapp";

const SHORTCUTS = [
  { href: "/mobile/prayer", label: "Prayer", icon: Clock },
  { href: "/mobile/prayer#jumuah", label: "Jumu'ah", icon: Landmark },
  { href: "/mobile/dues", label: "Dues", icon: Wallet },
  { href: "/mobile/dues#receipts", label: "Receipts", icon: ReceiptIndianRupee },
  { href: "/mobile/announcements", label: "Notices", icon: Bell },
  { href: "/mobile/announcements#events", label: "Events", icon: CalendarDays },
  { href: "/mobile/family#id", label: "Digital ID", icon: IdCard },
  { href: "/mobile/family", label: "Family", icon: Users },
  { href: "/mobile/contact#imam", label: "Imam", icon: UserRound },
  { href: "/mobile/contact", label: "Committee", icon: UsersRound },
];

export default async function MobileHomePage() {
  const { masjid, household, members, name, isSample, dues, committee } = await getMobileMember();
  const [prayer, notices, events, results] = await Promise.all([
    getPrayerSchedule(masjid.id),
    listAnnouncements(masjid.id),
    listEvents(masjid.id, { upcoming: true }),
    listFamilyResults(
      masjid.id,
      members.map((m) => m.id)
    ),
  ]);
  const notice = notices[0];
  const event = events[0];
  const result = results[0];
  const imam = committee.find((c) => c.role_code === "imam");
  const due = dues[0];
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

  return (
    <MobileShell
      header={
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-slate-700">Assalamu Alaikum</p>
            <h1 className="truncate text-xl font-bold text-slate-900">{name}</h1>
          </div>
          <Link
            href="/mobile/profile"
            aria-label="My profile"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-800 text-base font-semibold text-white ring-3 ring-white"
          >
            {initials(name)}
          </Link>
        </div>
      }
    >
      {isSample && (
        <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">
          Showing a sample family.{" "}
          <Link href="/login?next=/mobile" className="font-semibold underline underline-offset-2">
            Sign in
          </Link>{" "}
          with a registered number to see your own.
        </p>
      )}

      <MasjidBanner name={masjid.name} place={`${masjid.village_town}, ${masjid.district}`} />

      <nav aria-label="Shortcuts">
        <ul className="grid grid-cols-5 gap-y-4">
          {SHORTCUTS.map((s) => {
            const Icon = s.icon;
            return (
              <li key={s.label}>
                <Link href={s.href} className="flex flex-col items-center gap-1.5 text-xs text-slate-800">
                  <IconDisc>
                    <Icon className="h-5 w-5" />
                  </IconDisc>
                  {s.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {due && (
        <Link href="/mobile/dues" className="block">
          <MobileCard className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-600">Monthly fund, {formatMonth(due.month_label)}</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
                ₹{due.amount_inr.toLocaleString("en-IN")}
              </p>
              {due.status === "paid" ? (
                <p className="text-sm text-emerald-700">
                  Paid{due.paid_on ? ` on ${formatDay(due.paid_on)}` : ""}
                </p>
              ) : (
                <p className="text-sm text-amber-800">Not paid yet</p>
              )}
            </div>
            <IconDisc>
              <HandCoins className="h-5 w-5" />
            </IconDisc>
          </MobileCard>
        </Link>
      )}

      {prayer.isSet ? (
        <NextPrayerCard
          href="/mobile/prayer"
          today={today}
          times={{
            fajr: prayer.fajr_iqamah,
            dhuhr: prayer.dhuhr_iqamah,
            asr: prayer.asr_iqamah,
            maghrib: prayer.maghrib_iqamah,
            isha: prayer.isha_iqamah,
            jumuah: prayer.jumuah_salah,
          }}
        />
      ) : (
        <MobileCard>
          <p className="font-semibold text-slate-900">Prayer times</p>
          <p className="mt-1 text-sm text-slate-600">Your masjid has not published them yet.</p>
        </MobileCard>
      )}

      <div className={household && imam ? "grid grid-cols-[2fr_3fr] gap-4" : "grid gap-4"}>
        {household && <Link href="/mobile/family" className="block">
          <MobileCard className="h-full">
            <p className="text-xs text-slate-600">My family</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">{members.length}</p>
            <p className="text-sm text-slate-600">
              {members.length === 1 ? "member" : "members"}
            </p>
            <p className="mt-2 text-xs text-slate-600">{household.household_code}</p>
          </MobileCard>
        </Link>}
        {imam && (
          <MobileCard>
            <p className="text-xs text-slate-600">{imam.designation}</p>
            <p className="mt-0.5 font-semibold leading-snug text-slate-900">{imam.full_name}</p>
            <a
              href={buildCustomWhatsappUrl(imam.phone, "Assalamu Alaikum")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex h-10 items-center justify-center gap-2 rounded-full bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <MessageCircle className="h-4 w-4" />
              Message
            </a>
          </MobileCard>
        )}
      </div>

      {result && (
        <Link href="/mobile/results" className="block">
          <MobileCard className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-600">Latest madrasa result</p>
              <p className="mt-0.5 font-semibold text-slate-900">{result.student_name}</p>
              <p className="text-sm text-slate-600">{result.exam_name}</p>
            </div>
            <p className="shrink-0 text-2xl font-bold tabular-nums text-teal-800">
              {resultTotal(result.subjects).percent}%
            </p>
          </MobileCard>
        </Link>
      )}

      {notice && (
        <Link href="/mobile/announcements" className="block">
          <MobileCard>
            <p className="text-xs text-slate-600">Latest notice</p>
            <p className="mt-0.5 font-semibold text-slate-900">{notice.title}</p>
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-600">{notice.body}</p>
          </MobileCard>
        </Link>
      )}

      {event && (
        <Link href="/mobile/announcements#events" className="block">
          <MobileCard>
            <p className="text-xs text-slate-600">Next event</p>
            <p className="mt-0.5 font-semibold text-slate-900">{event.title}</p>
            <p className="mt-1 text-sm text-slate-600">
              {formatDay(event.date)}, {event.time}, {event.venue}
            </p>
          </MobileCard>
        </Link>
      )}
    </MobileShell>
  );
}
