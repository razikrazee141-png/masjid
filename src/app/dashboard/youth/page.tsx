import { AdminShell } from "@/components/layout/admin-shell";
import { YouthManager } from "@/components/phase5/youth-manager";
import { requireSection } from "@/lib/auth/guard";
import { listJobSeekers } from "@/lib/data/services";

export default async function YouthPage() {
  const ctx = await requireSection("/dashboard/youth");
  const items = await listJobSeekers(ctx.masjidId);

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
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Youth &amp; employment</h1>
        </div>
        <YouthManager items={items} />
      </div>
    </AdminShell>
  );
}
