import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FindLogin, PersonRow } from "@/components/platform/login-help";
import { MasjidList, StatusCounts } from "@/components/platform/masjid-list";
import { PlanPrices } from "@/components/platform/plan-prices";
import { PlatformRestricted, PlatformShell } from "@/components/platform/platform-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  findMasjids,
  getPlatformTotals,
  isPlatformAdmin,
  listPasswordRequests,
  listPlans,
  PAGE_SIZE,
  SHOW,
} from "@/lib/data/platform";
import { rupees } from "@/lib/subscription";

export const metadata: Metadata = { title: "All masjids" };

/** The longest waiting come first; the rest move up as these are answered. */
const REQUESTS_SHOWN = 10;

interface PlatformPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PlatformPage({ searchParams }: PlatformPageProps) {
  if (!(await isPlatformAdmin())) return <PlatformRestricted />;

  const params = await searchParams;
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const search = text("q").trim().slice(0, 100);
  const show = SHOW.find((s) => s === text("show")) ?? "all";
  const page = Math.min(Math.max(Math.trunc(Number(text("page"))) || 1, 1), 100_000);

  const [{ masjids, total }, totals, plans, requests] = await Promise.all([
    findMasjids({ search, show, page }),
    getPlatformTotals(),
    listPlans(),
    listPasswordRequests(),
  ]);
  // Past the last page, for example after the list became shorter.
  if (masjids.length === 0 && page > 1) {
    redirect(`/platform?${new URLSearchParams({ q: search, show })}`);
  }

  return (
    <PlatformShell>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="font-display text-2xl text-brand-900">All masjids</h1>
        <p className="text-sm text-slate-700">
          Received <strong className="tabular-nums text-slate-900">{rupees(totals.receivedMonth)}</strong> this
          month, <strong className="tabular-nums text-slate-900">{rupees(totals.receivedYear)}</strong> this year
        </p>
      </div>

      <StatusCounts counts={totals.counts} show={show} />

      {requests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Forgot their password ({requests.length})</CardTitle>
            <CardDescription>
              Send the new password only to the number shown here. Anyone can press &quot;Forgot password?&quot;
              with someone else&apos;s number.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-200">
              {requests.slice(0, REQUESTS_SHOWN).map((person) => (
                <li key={person.user_id} className="py-3 first:pt-0 last:pb-0">
                  <PersonRow person={person} request />
                </li>
              ))}
            </ul>
            {requests.length > REQUESTS_SHOWN && (
              <p className="mt-3 text-sm text-slate-600">
                {requests.length - REQUESTS_SHOWN} more appear as you answer these.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-5">
          <MasjidList masjids={masjids} total={total} pageSize={PAGE_SIZE} view={{ search, show, page }} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Reset or create a login</CardTitle>
            <CardDescription>For someone locked out, or the main admin of a new masjid.</CardDescription>
          </CardHeader>
          <CardContent>
            <FindLogin />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Plans and prices</CardTitle>
          </CardHeader>
          <CardContent>
            <PlanPrices plans={plans} />
          </CardContent>
        </Card>
      </div>

      <p className="text-sm text-slate-600">
        A masjid&apos;s families, accounts and welfare records stay private to it and are never shown here.
      </p>
    </PlatformShell>
  );
}
