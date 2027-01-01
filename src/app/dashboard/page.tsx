import Link from "next/link";
import {
  Bell,
  Building,
  CalendarDays,
  ClipboardList,
  Clock,
  FileBarChart2,
  BookOpenCheck,
  GraduationCap,
  HandCoins,
  HeartHandshake,
  House,
  Megaphone,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { MasjidBanner } from "@/components/mobile/masjid-banner";
import { IconDisc, MobileCard } from "@/components/mobile/mobile-card";
import { NextPrayerCard } from "@/components/mobile/next-prayer-card";
import { AdminShell } from "@/components/layout/admin-shell";
import { DashboardBalanceWidget } from "@/components/phase4/dashboard-balance-widget";
import { BulkWhatsappButton } from "@/components/whatsapp/bulk-whatsapp-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canOpen } from "@/lib/auth/access";
import { requireSection } from "@/lib/auth/guard";
import { getPrayerSchedule, listAnnouncements, listEvents, listTasks } from "@/lib/data/activities";
import { getFinance } from "@/lib/data/finance";
import { getOwnSubscription } from "@/lib/data/platform";
import { listDigitalIds, listHouseholds, listMembers } from "@/lib/data/people";
import { formatDay, formatMonth } from "@/lib/format";
import { subscriptionState } from "@/lib/subscription";
import { cn } from "@/lib/utils";

/** Marriage, youth and the assistant are in the menu; ten keeps this to two tidy rows. */
const SHORTCUTS = [
  { href: "/dashboard/households", label: "Families", icon: House },
  { href: "/dashboard/jamaat", label: "Members", icon: Users },
  { href: "/dashboard/finance", label: "Accounts", icon: Wallet },
  { href: "/dashboard/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/dashboard/communication", label: "Notices", icon: Bell },
  { href: "/dashboard/prayer", label: "Prayer", icon: Clock },
  { href: "/dashboard/committee", label: "Committee", icon: UsersRound },
  { href: "/dashboard/education", label: "Education", icon: GraduationCap },
  { href: "/dashboard/welfare", label: "Welfare", icon: HeartHandshake },
  { href: "/dashboard/properties", label: "Property", icon: Building },
  { href: "/dashboard/madrasa", label: "Results", icon: BookOpenCheck },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

export default async function DashboardPage() {
  const ctx = await requireSection("/dashboard");
  const can = (permission: string) => ctx.permissions.includes(permission);
  const seesFinance = can("finance.access");
  const seesHouseholds = can("households.manage");
  const seesAllTasks = can("committee.manage");
  const [prayer, finance, upcoming, notices, tasks, households, members, digitalIds, subscription] =
    await Promise.all([
      getPrayerSchedule(ctx.masjidId),
      getFinance(ctx),
      listEvents(ctx.masjidId, { upcoming: true }),
      listAnnouncements(ctx.masjidId),
      listTasks(ctx.masjidId),
      seesHouseholds ? listHouseholds(ctx.masjidId) : [],
      seesHouseholds ? listMembers(ctx.masjidId) : [],
      seesHouseholds ? listDigitalIds(ctx.masjidId) : [],
      ctx.roleCode === "masjid_super_admin" ? getOwnSubscription(ctx.masjidId) : null,
    ]);

  const events = upcoming.slice(0, 3);
  const announcements = notices.slice(0, 3);
  const pendingTasks = tasks.filter(
    (t) =>
      t.status !== "completed" &&
      // With Supabase the database has already kept this to the person's own tasks.
      (seesAllTasks || ctx.configured || t.assigned_to_name === ctx.userName)
  );

  const shortcuts = SHORTCUTS.filter((i) => canOpen(i.href, ctx.permissions)).slice(0, 10);
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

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
        <div className="hidden items-center gap-2.5 lg:flex">
          <h1 className="font-display leading-tight text-slate-900">
            {ctx.roleCode === "masjid_super_admin" ? "Overview" : `Assalamu Alaikum, ${ctx.userName}`}
          </h1>
          {!ctx.configured && <Badge variant="gold">Local Preview</Badge>}
        </div>

        {subscription && ["trial", "paid"].includes(subscriptionState(subscription)) && (
          <p className="text-sm text-slate-700">
            Your plan: <span className="font-semibold text-brand-900">{subscription.planName}</span>, until{" "}
            {formatDay(subscription.end)}
          </p>
        )}
        {subscription && ["ending", "ended"].includes(subscriptionState(subscription)) && (
          <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">
            Your plan, {subscription.planName}, {subscriptionState(subscription) === "ended" ? "ended" : "ends"} on {formatDay(subscription.end)}.
            Contact the app administrator to renew it.
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="space-y-5">
            <MasjidBanner name={ctx.masjidName} place={ctx.masjidLocation} />

            <nav aria-label="Shortcuts">
              <ul className={cn("flex flex-wrap gap-y-4", shortcuts.length < 5 && "justify-center")}>
                {shortcuts.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href} className="w-1/5">
                      <Link
                        href={item.href}
                        className="flex flex-col items-center gap-1.5 text-xs text-slate-800 hover:text-teal-800"
                      >
                        <IconDisc>
                          <Icon className="h-5 w-5" />
                        </IconDisc>
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className="space-y-4">
            {seesFinance && (
              <Link href="/dashboard/finance" className="block">
                <MobileCard className="flex items-center justify-between gap-3">
                  <span>
                    <span className="block text-xs text-slate-600">
                      Collected, {formatMonth(finance.monthLabel)}
                    </span>
                    <span className="mt-0.5 block text-2xl font-bold tabular-nums text-slate-900">
                      {rupees(finance.monthlyCollected)}
                    </span>
                    <span className="block text-sm text-slate-600">
                      Still due:{" "}
                      <span className="font-semibold text-amber-800">
                        {rupees(finance.monthlyPending)}
                      </span>{" "}
                      from {finance.pendingContributions.length}{" "}
                      {finance.pendingContributions.length === 1 ? "family" : "families"}
                    </span>
                  </span>
                  <IconDisc>
                    <HandCoins className="h-5 w-5" />
                  </IconDisc>
                </MobileCard>
              </Link>
            )}

            {prayer.isSet ? (
              <NextPrayerCard
                href={can("prayer.manage") ? "/dashboard/prayer" : undefined}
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
                <p className="font-semibold text-slate-900">Prayer times are not set</p>
                <p className="mt-1 text-sm text-slate-600">
                  Members can&apos;t see them until they are saved.
                </p>
                {can("prayer.manage") && (
                  <Link href="/dashboard/prayer" className="mt-3 inline-block">
                    <Button>Set prayer times</Button>
                  </Link>
                )}
              </MobileCard>
            )}

            {seesHouseholds && (
              <div className="grid grid-cols-2 gap-4">
                <Link href="/dashboard/households" className="block">
                  <MobileCard className="h-full">
                    <p className="text-xs text-slate-600">Families</p>
                    <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
                      {households.length.toLocaleString("en-IN")}
                    </p>
                    <p className="text-sm text-slate-600">registered</p>
                  </MobileCard>
                </Link>
                <Link href="/dashboard/jamaat" className="block">
                  <MobileCard className="h-full">
                    <p className="text-xs text-slate-600">Jamaat members</p>
                    <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
                      {members.length.toLocaleString("en-IN")}
                    </p>
                    <p className="text-sm text-slate-600">{digitalIds.length} with a digital ID</p>
                  </MobileCard>
                </Link>
              </div>
            )}

            {seesFinance && (
              <div className="flex flex-wrap gap-2">
                {seesFinance && seesHouseholds && <BulkWhatsappButton
                  label="Message members"
                  variant="outline"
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
                  events={upcoming
                    .map((e) => ({
                      id: e.id,
                      title: e.title,
                      date: e.date,
                      time: e.time,
                      venue: e.venue,
                      description: e.description,
                    }))}
                />}
                {ctx.isSuperAdmin && (
                  <Link href="/dashboard/finance?tab=funds">
                    <Button>Manage funds</Button>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Main Fund (Monthly Fund) Balance List & WhatsApp Reminders */}
        {seesFinance && <DashboardBalanceWidget
          masjidName={ctx.masjidName}
          monthLabel={finance.monthLabel}
          mainFund={finance.mainFund}
          monthlyContributions={finance.monthlyContributions}
          monthlyCollected={finance.monthlyCollected}
          monthlyPending={finance.monthlyPending}
          fundTotals={finance.fundTotals}
        />}

        {/* Events, Announcements & Pending Tasks */}
        <div className="grid gap-6 xl:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-gold-600" />
                Upcoming events
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200">
              {events.length === 0 && <p className="text-sm text-slate-600">No events planned yet.</p>}
              {events.map((e) => (
                <div key={e.id} className="py-3 text-sm first:pt-0 last:pb-0 space-y-0.5">
                  <p className="font-semibold text-brand-900">{e.title}</p>
                  <p className="text-slate-500">
                    {e.date} · {e.time} · {e.venue}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-gold-600" />
                Announcements
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200">
              {announcements.length === 0 && <p className="text-sm text-slate-600">Nothing announced yet.</p>}
              {announcements.map((a) => (
                <div key={a.id} className="py-3 text-sm first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-brand-900 truncate">{a.title}</p>
                    <Badge
                      variant={a.priority === "emergency" ? "danger" : a.priority === "important" ? "warning" : "neutral"}
                      className="shrink-0"
                    >
                      {a.priority}
                    </Badge>
                  </div>
                  <p className="text-slate-600 line-clamp-2">{a.body}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-gold-600" />
                {seesAllTasks ? "Open tasks" : "Your tasks"} ({pendingTasks.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200">
              {pendingTasks.length === 0 ? (
                <p className="text-xs text-slate-500">Nothing waiting.</p>
              ) : (
                pendingTasks.map((t) => (
                  <div key={t.id} className="py-3 text-sm first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-brand-900 truncate">{t.title}</p>
                      <p className="text-slate-500">{t.assigned_to_name}</p>
                    </div>
                    <Badge variant={t.status === "in_progress" ? "gold" : "warning"} className="shrink-0">
                      {t.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

      </div>
    </AdminShell>
  );
}
