import { AdminShell } from "@/components/layout/admin-shell";
import { WelfareManager } from "@/components/phase5/welfare-manager";
import { requireSection } from "@/lib/auth/guard";
import { listWelfare } from "@/lib/data/services";

export default async function WelfarePage() {
  const ctx = await requireSection("/dashboard/welfare");
  const items = await listWelfare(ctx.masjidId);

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
        <div className="flex items-center gap-2">
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Welfare</h1>
        </div>
        <WelfareManager items={items} />
      </div>
    </AdminShell>
  );
}
