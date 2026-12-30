"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  markContributionPaidAction,
  recordWhatsappReminderAction,
} from "@/app/actions/phase4";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DemoContribution, DemoFund } from "@/lib/demo/phase4-store";
import {
  buildBalanceSummaryMessage,
  buildWhatsappReminderUrl,
} from "@/lib/whatsapp";
import { BulkWhatsappButton } from "@/components/whatsapp/bulk-whatsapp-modal";

interface DashboardBalanceWidgetProps {
  masjidName: string;
  monthLabel: string;
  mainFund: DemoFund;
  monthlyContributions: DemoContribution[];
  monthlyCollected: number;
  monthlyPending: number;
  fundTotals: Array<{ fund: DemoFund; collected: number; pending: number }>;
}

const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function DashboardBalanceWidget({
  masjidName,
  monthLabel,
  mainFund,
  monthlyContributions,
  monthlyCollected,
  monthlyPending,
  fundTotals,
}: DashboardBalanceWidgetProps) {
  const router = useRouter();
  const [copied, setCopied] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const pendingItems = monthlyContributions.filter((c) => c.status === "pending");
  const paidCount = monthlyContributions.length - pendingItems.length;
  const totalExpected = monthlyCollected + monthlyPending;
  const progressPct =
    totalExpected > 0 ? Math.round((monthlyCollected / totalExpected) * 100) : 0;

  async function handleCopySummary() {
    const text = buildBalanceSummaryMessage({
      masjidName,
      fundName: mainFund.name,
      monthLabel,
      pendingItems,
      totalPending: monthlyPending,
      totalCollected: monthlyCollected,
    });
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRemind(c: DemoContribution) {
    if (!c.phone) return;
    const url = buildWhatsappReminderUrl({
      phone: c.phone,
      masjidName,
      memberName: c.head_of_family,
      householdCode: c.household_code,
      fundName: mainFund.name,
      monthLabel: c.month_label,
      amountInr: c.amount_inr,
    });
    window.open(url, "_blank", "noopener,noreferrer");
    setBusyId(c.id);
    saved(await recordWhatsappReminderAction(c.id));
    setBusyId(null);
    router.refresh();
  }

  async function handleMarkPaid(c: DemoContribution) {
    setBusyId(c.id);
    saved(await markContributionPaidAction(c.id));
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-3">
      {/* Main Monthly Fund Balance List */}
      <Card className="min-w-0 xl:col-span-2">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="h-4 w-4 text-gold-600" />
                {mainFund.name} dues, {monthLabel}
              </CardTitle>
              <CardDescription className="mt-1">
                ₹{(mainFund.default_amount_inr ?? 500).toLocaleString("en-IN")} a
                month from each of {monthlyContributions.length} households.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingItems.length > 0 && (
                <BulkWhatsappButton
                  label={`Remind all (${pendingItems.length})`}
                  variant="outline"
                  className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                  masjidName={masjidName}
                  fundName={mainFund.name}
                  monthLabel={monthLabel}
                  defaultAudience="pending"
                  defaultPreset="monthly_due"
                  recipients={monthlyContributions.map((c) => ({
                    id: c.id,
                    contributionId: c.id,
                    name: c.head_of_family,
                    householdCode: c.household_code,
                    phone: c.phone,
                    status: c.status,
                    amountInr: c.amount_inr,
                    monthLabel: c.month_label,
                  }))}
                />
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopySummary}
                title="Copy pending balance summary for WhatsApp group"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy list
                  </>
                )}
              </Button>
              <Link href="/dashboard/finance">
                <Button variant="default" size="sm">
                  Open accounts <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Collection Progress */}
          <div className="mt-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between text-xs">
              <span className="text-slate-600">
                Collected:{" "}
                <strong className="text-emerald-700">
                  {fmt(monthlyCollected)}
                </strong>{" "}
                ({paidCount} paid)
              </span>
              <span className="text-slate-600">
                Still due:{" "}
                <strong className="text-amber-700">
                  {fmt(monthlyPending)}
                </strong>{" "}
                ({pendingItems.length} pending)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          {pendingItems.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-emerald-700 font-medium">
              Alhamdulillah! All members have cleared their {mainFund.name} for{" "}
              {monthLabel}.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-y border-slate-200 bg-surface text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Member / Household</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">Phone</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingItems.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-brand-900">
                        {c.head_of_family}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono">{c.household_code}</span>
                        <span className="font-mono md:hidden">{c.phone}</span>
                        {c.reminder_count > 0 && (
                          <Badge variant="neutral" className="text-xs">
                            Reminded {c.reminder_count}x
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="hidden px-4 py-2.5 font-mono text-xs text-slate-600 md:table-cell">
                      {c.phone || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-amber-700">
                      {fmt(c.amount_inr)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col items-stretch justify-end gap-1.5 sm:flex-row sm:items-center">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!c.phone || busyId === c.id}
                          onClick={() => handleRemind(c)}
                          className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Remind
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          disabled={busyId === c.id}
                          onClick={() => handleMarkPaid(c)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Paid
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Active Funds Overview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gold-600" />
              Funds
            </CardTitle>
            <Badge variant="neutral" className="text-xs">
              {fundTotals.length} active
            </Badge>
          </div>
          <CardDescription>
            Collected so far in each fund.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-200">
          {fundTotals.map(({ fund, collected, pending }) => (
            <div
              key={fund.id}
              className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-semibold text-brand-900 truncate">
                    {fund.name}
                  </p>
                  {fund.is_main && (
                    <Badge variant="gold" className="text-xs px-1.5 py-0">
                      Main
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {fund.is_main
                    ? `Pending: ${fmt(pending)}`
                    : fund.target_amount_inr
                    ? `Target: ${fmt(fund.target_amount_inr)}`
                    : "No target set"}
                </p>
              </div>
              <span className="font-bold text-emerald-700 shrink-0">
                {fmt(collected)}
              </span>
            </div>
          ))}

          <Link href="/dashboard/finance?tab=funds" className="block pt-4">
            <Button variant="outline" size="sm" className="w-full">
              Manage funds
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
