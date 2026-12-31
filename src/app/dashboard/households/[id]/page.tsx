import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { IssueLoginButton } from "@/components/auth/issue-login";
import { AdminShell } from "@/components/layout/admin-shell";
import { HouseholdDetailManager } from "@/components/phase2/household-detail-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireSection } from "@/lib/auth/guard";
import { normalizePhoneE164 } from "@/lib/utils";
import { getHousehold, listDigitalIds, listLogins, listMembers } from "@/lib/data/people";

interface HouseholdDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function HouseholdDetailPage({ params }: HouseholdDetailPageProps) {
  const { id } = await params;
  const ctx = await requireSection("/dashboard/households");

  const household = await getHousehold(ctx.masjidId, id);
  if (!household) {
    notFound();
  }

  const [members, digitalIds, logins] = await Promise.all([
    listMembers(ctx.masjidId, household.id),
    listDigitalIds(ctx.masjidId, household.id),
    listLogins(ctx.masjidId),
  ]);

  const canIssue =
    logins !== null &&
    (ctx.permissions.includes("users.manage") || ctx.permissions.includes("households.manage"));
  const loginPhones = logins?.map((l) => l.phone) ?? [];
  const ownPhone = ctx.userPhone ? normalizePhoneE164(ctx.userPhone) : null;
  const headPhone = household.phone ? normalizePhoneE164(household.phone) : null;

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
          <div className="space-y-1">
            <Link href="/dashboard/households">
              <Button variant="ghost" size="sm" className="-ml-2 text-slate-600">
                <ArrowLeft className="h-4 w-4" />
                Back to Households
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
                {household.head_of_family}
              </h1>
              <Badge variant="gold" className="font-mono">
                {household.household_code}
              </Badge>
              <Badge variant={household.status === "active" ? "success" : "warning"}>
                {household.status}
              </Badge>
            </div>
          </div>
        </div>

        <Card>
          <CardContent className="p-5 grid gap-4 sm:grid-cols-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 text-gold-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Contact</p>
                <p className="font-medium text-brand-900">{household.phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 text-gold-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">{household.ward_area}</p>
                <p className="font-medium text-brand-900">{household.address}</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Occupation / Employment</p>
              <p className="font-medium text-brand-900">
                {household.occupation ?? household.employment_summary ?? "—"}
              </p>
            </div>
            {canIssue && headPhone && headPhone !== ownPhone && (
              <div className="border-t border-slate-200 pt-4 sm:col-span-3">
                <p className="mb-2 text-slate-700">
                  {loginPhones.includes(headPhone)
                    ? "This number can sign in to the Jamaat app."
                    : "This number cannot sign in to the Jamaat app yet."}
                </p>
                <IssueLoginButton
                  name={household.head_of_family}
                  phone={headPhone}
                  hasLogin={loginPhones.includes(headPhone)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <HouseholdDetailManager
          householdId={household.id}
          members={members}
          digitalIds={digitalIds}
          loginPhones={canIssue ? loginPhones : null}
          hideLoginFor={[headPhone, ownPhone]}
        />
      </div>
    </AdminShell>
  );
}
