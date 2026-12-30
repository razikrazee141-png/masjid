import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { PrayerDay } from "@/components/prayer/prayer-day";
import { Button } from "@/components/ui/button";

const SAMPLE_TIMES = {
  fajr: "05:45 AM",
  dhuhr: "01:15 PM",
  asr: "04:45 PM",
  maghrib: "06:20 PM",
  isha: "08:15 PM",
  jumuah: "01:30 PM",
};

const WORK = [
  {
    title: "Households and members",
    body: "One register of every family, their members and their digital Jamaat IDs. Add them one at a time or import a CSV list.",
  },
  {
    title: "Monthly fund and accounts",
    body: "See who has paid and who is due, send a WhatsApp reminder, and record donations, expenses and salaries.",
  },
  {
    title: "Prayer times and events",
    body: "Keep adhan, iqamah and Jumu'ah times current, and publish programmes and notices to the Jamaat.",
  },
  {
    title: "Committee",
    body: "Roles and permissions for each office holder, with meetings, minutes, resolutions and tasks.",
  },
  {
    title: "Welfare, education and nikah",
    body: "Follow each assistance request, scholarship and nikah application from submission to decision.",
  },
  {
    title: "Property and reports",
    body: "List masjid assets and repairs, and export the accounts when the committee or auditor asks.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/">
            <MasjidLogo />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-6">
            <Link href="/mobile" className="hidden text-sm text-slate-700 hover:text-brand-900 md:inline">
              Jamaat view
            </Link>
            <Link href="/platform" className="hidden text-sm text-slate-700 hover:text-brand-900 md:inline">
              Platform console
            </Link>
            <Link href="/login">
              <Button variant="outline">Sign in</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pt-20">
          <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
            <h1 className="font-display text-4xl leading-[1.1] text-brand-900 sm:text-5xl lg:text-6xl">
              The office of your masjid, kept in good order
            </h1>
            <div>
              <p className="text-lg leading-relaxed text-slate-700">
                Households, accounts, prayer times and committee work in one
                place, so the people you serve get a clear answer.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/login?next=/onboarding">
                  <Button size="lg">
                    Register your masjid
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button size="lg" variant="outline">
                    Open the dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </div>
          <PrayerDay
            className="mt-12"
            times={SAMPLE_TIMES}
            note="Sample timetable, shown in India time"
          />
        </section>

        <section className="border-t border-slate-200 bg-surface">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:px-8 lg:py-20">
            <h2 className="font-display text-3xl leading-tight text-brand-900">
              What the committee can do here
            </h2>
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {WORK.map((w) => (
                <div key={w.title} className="border-t border-slate-300 py-6">
                  <dt className="font-semibold text-brand-900">{w.title}</dt>
                  <dd className="mt-2 leading-relaxed text-slate-700">{w.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="bg-brand-950 text-brand-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm sm:px-6 lg:px-8">
          <MasjidLogo tone="light" />
          <span>© 2026 NextGen Masjid</span>
        </div>
      </footer>
    </div>
  );
}
