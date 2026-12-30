import { AdminShell } from "@/components/layout/admin-shell";
import { HouseholdsManager } from "@/components/phase2/households-manager";
import { Badge } from "@/components/ui/badge";
import { requireSection } from "@/lib/auth/guard";
import { listHouseholds, listMembers } from "@/lib/data/people";

export default async function HouseholdsPage() {
  const ctx = await requireSection("/dashboard/households");
  const [registered, members] = await Promise.all([
    listHouseholds(ctx.masjidId),
    listMembers(ctx.masjidId),
  ]);
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.household_id, (counts.get(m.household_id) ?? 0) + 1);
  const households = registered.map((h) => ({ ...h, member_count: counts.get(h.id) ?? 0 }));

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
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Households</h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Register households, manage family members, and bulk import/export via CSV.
            </p>
          </div>
          <Badge variant="gold">{households.length} Registered Household(s)</Badge>
        </div>

        <HouseholdsManager households={households} />
      </div>
    </AdminShell>
  );
}
