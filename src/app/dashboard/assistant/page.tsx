import { CalendarDays, MessageCircle, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { AiAssistant } from "@/components/phase7/ai-assistant";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireSection } from "@/lib/auth/guard";
import { getCommunityCounts } from "@/lib/data/people";

const WA_TEMPLATES = [
  { name: "prayer_update", title: "Prayer Timing Update", status: "Approved Template" },
  { name: "donation_receipt", title: "Official Donation Receipt", status: "Approved Template" },
  { name: "contribution_reminder", title: "Monthly Contribution Reminder", status: "Approved Template" },
  { name: "emergency_alert", title: "Urgent Community Alert", status: "Approved Template" },
];

export default async function AssistantPage() {
  const ctx = await requireSection("/dashboard/assistant");
  const { members, students, employed, job_seekers: seeking } = await getCommunityCounts(ctx.masjidId);
  const total = members || 1;

  let hijriToday = "Hijri Calendar";
  try {
    hijriToday = new Intl.DateTimeFormat("en-TN-u-ca-islamic", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  } catch {
    hijriToday = "Hijri date ready";
  }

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
                Assistant
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              AI admin assistant, Hijri &amp; Ramadan calendar, WhatsApp Business templates, and privacy-protected analytics.
            </p>
          </div>
          <Badge variant="gold" className="text-xs">
            <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
            {hijriToday}
          </Badge>
        </div>

        <AiAssistant />

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Privacy-Protected Community Analytics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Community Development Analytics
              </CardTitle>
              <CardDescription>
                Aggregated statistics without exposing individual identities.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {[
                { label: "Employed / Self-Employed", value: employed, pct: Math.round((employed / total) * 100), color: "bg-emerald-600" },
                { label: "Active Students", value: students, pct: Math.round((students / total) * 100), color: "bg-brand-900" },
                { label: "Job Seekers", value: seeking, pct: Math.round((seeking / total) * 100), color: "bg-gold-500" },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>{bar.label}</span>
                    <span>
                      {bar.value} ({bar.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${Math.max(bar.pct, 4)}%` }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* WhatsApp Business Template Center */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-emerald-600" />
                WhatsApp Business Templates
              </CardTitle>
              <CardDescription>
                Configure Meta API credentials in <code>.env.local</code> to enable live dispatch.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {WA_TEMPLATES.map((tpl) => (
                <div key={tpl.name} className="flex items-center justify-between rounded-lg bg-surface p-3 border border-slate-200/70">
                  <div>
                    <p className="text-xs font-semibold text-brand-900">{tpl.title}</p>
                    <p className="font-mono text-xs text-slate-500">{tpl.name}</p>
                  </div>
                  <Badge variant="success" className="text-xs">
                    {tpl.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
