import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { HeaderSignOutButton } from "@/components/mobile/sign-out-button";
import { PlatformLoginForm } from "@/components/auth/issue-login";
import { TenantStatusActions } from "@/components/platform/tenant-status-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTenantContext } from "@/lib/auth/session";
import { getShellContext } from "@/lib/auth/shell-context";
import { getDemoState } from "@/lib/demo/store";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import type { Database } from "@/types/database";

type MasjidRow = Database["public"]["Tables"]["masjids"]["Row"];
type PlanRow = Database["public"]["Tables"]["subscription_plans"]["Row"];

export default async function PlatformAdminPage() {
  const configured = isSupabaseConfigured();
  const context = configured ? await getTenantContext() : null;

  let masjids: MasjidRow[] = [];
  let plans: PlanRow[] = [];
  let canManage = false;

  if (!configured) {
    if ((await getShellContext()).isPlatformAdmin) {
    const demoState = getDemoState();
    masjids = demoState.masjids;
    plans = demoState.plans;
    canManage = true;
    }
  } else if (context?.isPlatformAdmin) {
    canManage = true;
    const supabase = await createClient();
    const [{ data: mData }, { data: pData }] = await Promise.all([
      supabase.from("masjids").select("*").order("created_at", { ascending: false }),
      supabase.from("subscription_plans").select("*").order("monthly_price_inr", { ascending: true }),
    ]);
    masjids = mData ?? [];
    plans = pData ?? [];
  }

  return (
    <div className="teal-wash min-h-screen">
      <header className="border-b border-slate-200 bg-brand-900 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/">
              <MasjidLogo tone="light" />
            </Link>
            <Badge className="hidden bg-gold-500/20 text-gold-400 sm:inline-flex">
              Platform Super Admin
            </Badge>
            {!configured && (
              <Badge className="hidden bg-white/10 text-white sm:inline-flex">
                Local Preview
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
          <Link href="/dashboard">
            <Button
              variant="outline"
              size="sm"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              Dashboard
            </Button>
          </Link>
          <HeaderSignOutButton configured={configured} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="rounded-xl border border-gold-500/30 bg-gold-100/50 p-4 flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-gold-600 shrink-0" />
          <div className="text-xs leading-relaxed text-brand-900">
            <strong>Tenant Privacy Guarantee:</strong> Platform administrators manage tenant registrations, approval status, and subscriptions only. Access to any Masjid&apos;s private financial or household records requires an explicit, time-boxed, audited entry in <code>support_access_grants</code> approved by that Masjid&apos;s Super Admin.
          </div>
        </div>

        {!canManage ? (
          <Card className="border-red-200">
            <CardHeader className="flex flex-row items-center gap-3">
              <ShieldAlert className="h-6 w-6 text-red-600" />
              <div>
                <CardTitle>Restricted Platform Area</CardTitle>
                <CardDescription>
                  Your account is not listed as an active Platform Super Admin in <code>public.platform_admins</code>.
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Registered Masjids ({masjids.length})</CardTitle>
                <CardDescription>
                  Approve pending registrations or suspend tenants.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {masjids.length === 0 ? (
                  <p className="py-6 text-sm text-slate-500 text-center">
                    No Masjids registered yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 pr-4">Masjid</th>
                          <th className="py-2.5 pr-4">Code</th>
                          <th className="py-2.5 pr-4">Location</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {masjids.map((m) => (
                          <tr key={m.id}>
                            <td className="py-3 pr-4 font-medium text-brand-900">{m.name}</td>
                            <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                              {m.masjid_code}
                            </td>
                            <td className="py-3 pr-4 text-slate-600">
                              {m.village_town}, {m.district}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={
                                  m.status === "active"
                                    ? "success"
                                    : m.status === "pending"
                                    ? "warning"
                                    : "danger"
                                }
                              >
                                {m.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right">
                              <TenantStatusActions
                                masjidId={m.id}
                                currentStatus={m.status}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {configured && (
              <Card>
                <CardHeader>
                  <CardTitle>Create a login</CardTitle>
                  <CardDescription>
                    For a new masjid&apos;s main admin, or anyone who is locked out. After signing in,
                    a new admin registers their masjid.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PlatformLoginForm />
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Subscription Plans</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-3">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className="rounded-lg border border-slate-200 bg-surface p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-brand-900">{plan.name}</span>
                        <Badge variant="gold">₹{plan.monthly_price_inr}/mo</Badge>
                      </div>
                      <p className="text-xs text-slate-600">{plan.description}</p>
                      <p className="text-xs text-slate-500">
                        Max households: {plan.max_households ?? "Unlimited"} · Committee:{" "}
                        {plan.max_committee_members ?? "Unlimited"}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
