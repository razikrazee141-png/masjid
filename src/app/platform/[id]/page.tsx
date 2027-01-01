import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { PersonRow } from "@/components/platform/login-help";
import { PlatformRestricted, PlatformShell } from "@/components/platform/platform-shell";
import { MasjidStatusBadge, SubscriptionBadge } from "@/components/platform/subscription-badge";
import { PaymentHistory, SubscriptionManager } from "@/components/platform/subscription-manager";
import { TenantStatusActions } from "@/components/platform/tenant-status-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getPlatformMasjid,
  isPlatformAdmin,
  listOfficeLogins,
  listPayments,
  listPlans,
} from "@/lib/data/platform";
import { formatDay } from "@/lib/format";
import { subscriptionState } from "@/lib/subscription";
import { buildCustomWhatsappUrl } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Masjid" };

export default async function PlatformMasjidPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isPlatformAdmin())) return <PlatformRestricted />;
  const { id } = await params;
  const entry = await getPlatformMasjid(id);
  if (!entry) notFound();
  const [plans, payments, people] = await Promise.all([
    listPlans(),
    listPayments(id),
    listOfficeLogins(id),
  ]);

  const { masjid, subscription } = entry;
  const state = subscriptionState(subscription);
  const reminder =
    subscription && (state === "ending" || state === "ended")
      ? `Assalamu Alaikum. The app subscription of *${masjid.name}* ${
          state === "ended" ? "ended" : "ends"
        } on ${formatDay(subscription.end)}. Please send the renewal payment when you can. JazakAllah Khair.`
      : null;

  const details = [
    ["Masjid code", masjid.masjid_code],
    ["Address", `${masjid.address}, ${masjid.village_town}, ${masjid.district}, ${masjid.state} ${masjid.pin_code}`],
    ["Contact number", masjid.contact_number],
    ["Email", masjid.email],
    ["Registration number", masjid.registration_number],
    ["Registered on", formatDay(masjid.created_at)],
    ["Families", String(entry.families)],
    ["Office holders with a login", String(entry.officeHolders)],
    ["Last office sign-in", entry.lastSignIn ? formatDay(entry.lastSignIn) : "Never"],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <PlatformShell>
      <div>
        <Link
          href="/platform"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          All masjids
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl text-brand-900">{masjid.name}</h1>
            <MasjidStatusBadge status={masjid.status} />
          </div>
          <TenantStatusActions masjidId={masjid.id} currentStatus={masjid.status} />
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Subscription</CardTitle>
              {state === "ended" && masjid.status === "active" && (
                <CardDescription>
                  The masjid can still use the app. Press Suspend above if you want to stop it.
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-slate-600">
                  <p className="text-base font-semibold text-slate-900">{entry.planName ?? "No plan yet"}</p>
                  {subscription && (
                    <p>
                      {state === "ended" ? "Ended on" : "Runs until"} {formatDay(subscription.end)}
                    </p>
                  )}
                </div>
                <SubscriptionBadge subscription={subscription} />
              </div>
              <SubscriptionManager masjidId={masjid.id} plans={plans} subscription={subscription} />
              {reminder && entry.adminPhone && (
                <a
                  href={buildCustomWhatsappUrl(entry.adminPhone, reminder)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block"
                >
                  <Button variant="outline" size="sm" tabIndex={-1}>
                    <MessageCircle className="h-4 w-4" />
                    Send a WhatsApp reminder
                  </Button>
                </a>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            <CardContent>
              <PaymentHistory payments={payments} plans={plans} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Office logins</CardTitle>
              <CardDescription>
                The masjid can reset its own committee and families. Families are not listed here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {people.length === 0 ? (
                <p className="text-sm text-slate-600">Nobody has a login yet.</p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {people.map((person) => (
                    <li key={person.user_id} className="py-3 first:pt-0 last:pb-0">
                      <PersonRow person={person} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                {details.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[9rem_1fr] gap-3">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="min-w-0 break-words text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </PlatformShell>
  );
}
