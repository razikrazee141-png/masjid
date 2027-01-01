import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { MasjidStatusBadge, SubscriptionBadge } from "@/components/platform/subscription-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlatformMasjid, PlatformTotals, Show } from "@/lib/data/platform";
import { formatDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const LABELS: Record<Show, string> = {
  all: "Registered masjids",
  pending: "Waiting for approval",
  suspended: "Suspended",
  declined: "Declined",
  trial: "On free trial",
  paid: "Paid",
  ending: "Ending in 14 days",
  ended: "Subscription ended",
};

interface View {
  search: string;
  show: Show;
  page: number;
}

function hrefFor({ search, show, page }: View): string {
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (show !== "all") query.set("show", show);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/platform?${text}` : "/platform";
}

/** Every status with its count. Pressing one lists those masjids. */
export function StatusCounts({ counts, show }: { counts: PlatformTotals["counts"]; show: Show }) {
  return (
    <nav aria-label="Status">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(LABELS) as Show[]).map((key) => (
          <li key={key}>
            <Link
              href={hrefFor({ search: "", show: key, page: 1 })}
              aria-current={show === key ? "true" : undefined}
              className={cn(
                "block h-full rounded-2xl border p-4 shadow-[0_2px_10px_rgb(15_90_85/0.08)]",
                show === key
                  ? "border-brand-900 bg-brand-900 text-white"
                  : key === "pending" && counts.pending > 0
                    ? "border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400"
                    : "border-brand-900/5 bg-white text-slate-600 hover:border-brand-900/30"
              )}
            >
              <span className="block text-sm">{LABELS[key]}</span>
              <span
                className={cn("mt-1 block text-2xl font-bold tabular-nums", show !== key && "text-slate-900")}
              >
                {counts[key].toLocaleString("en-IN")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const button = (
    <Button size="sm" variant="outline" tabIndex={-1} disabled={!href}>
      {children}
    </Button>
  );
  return href ? <Link href={href}>{button}</Link> : button;
}

/** Requests that are waiting or declined have no running subscription to show. */
function isRegistered(status: string) {
  return status === "active" || status === "suspended";
}

export function MasjidList({
  masjids,
  total,
  pageSize,
  view,
}: {
  masjids: PlatformMasjid[];
  total: number;
  pageSize: number;
  view: View;
}) {
  const from = (view.page - 1) * pageSize + 1;
  const number = (n: number) => n.toLocaleString("en-IN");

  return (
    <div className="space-y-4">
      <form action="/platform" className="flex gap-2" role="search">
        {view.show !== "all" && <input type="hidden" name="show" value={view.show} />}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
          <Input
            key={view.search}
            type="search"
            name="q"
            aria-label="Search masjids"
            placeholder="Name, code, town or admin's number"
            className="pl-10"
            defaultValue={view.search}
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>
          {total === 0
            ? "No masjid matches."
            : `${view.search && view.show === "all" ? "Found" : LABELS[view.show]}: ${number(from)} to ${number(from + masjids.length - 1)} of ${number(total)}`}
        </p>
        {(view.search || view.show !== "all") && (
          <Link href="/platform" className="font-medium text-brand-900 hover:underline">
            Show all
          </Link>
        )}
      </div>

      <ul className="divide-y divide-slate-200">
        {masjids.map((m) => (
          <li key={m.masjid.id}>
            <Link
              href={`/platform/${m.masjid.id}`}
              className="-mx-2 grid gap-x-4 gap-y-2 rounded-xl px-2 py-4 text-sm text-slate-600 hover:bg-slate-50 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr]"
            >
              <span className="min-w-0">
                <span className="block text-base font-semibold text-brand-900">{m.masjid.name}</span>
                <span className="block">
                  {m.masjid.village_town}, {m.masjid.district}
                </span>
                <span className="block">{m.masjid.masjid_code}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-slate-900">{m.adminName ?? "No admin"}</span>
                <span className="block">{m.adminPhone}</span>
              </span>
              <span>
                <span className="flex flex-wrap gap-1.5">
                  <MasjidStatusBadge status={m.masjid.status} />
                  {isRegistered(m.masjid.status) && <SubscriptionBadge subscription={m.subscription} />}
                </span>
                {!isRegistered(m.masjid.status) ? (
                  <span className="mt-1 block">Asked on {formatDay(m.masjid.created_at)}</span>
                ) : (
                  m.subscription && (
                    <span className="mt-1 block">
                      {m.planName}, until {formatDay(m.subscription.end)}
                    </span>
                  )
                )}
              </span>
              <span>
                <span className="block">
                  {number(m.families)} {m.families === 1 ? "family" : "families"}
                </span>
                <span className="block">
                  {m.lastSignIn ? `Office signed in ${formatDay(m.lastSignIn)}` : "Office has not signed in"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {total > pageSize && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          <PageLink href={view.page > 1 ? hrefFor({ ...view, page: view.page - 1 }) : null}>
            <ChevronLeft className="h-4 w-4" />
            Previous
          </PageLink>
          <span className="text-sm tabular-nums text-slate-600">
            Page {number(view.page)} of {number(Math.ceil(total / pageSize))}
          </span>
          <PageLink href={view.page * pageSize < total ? hrefFor({ ...view, page: view.page + 1 }) : null}>
            Next
            <ChevronRight className="h-4 w-4" />
          </PageLink>
        </nav>
      )}
    </div>
  );
}
