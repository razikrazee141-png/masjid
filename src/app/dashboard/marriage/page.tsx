import { AdminShell } from "@/components/layout/admin-shell";
import { MarriageManager } from "@/components/phase5/marriage-manager";
import { requireSection } from "@/lib/auth/guard";
import { listMarriages } from "@/lib/data/services";

export default async function MarriagePage() {
  const ctx = await requireSection("/dashboard/marriage");
  const items = await listMarriages(ctx.masjidId);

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
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Marriage</h1>
        </div>
        <MarriageManager items={items} />
      </div>
    </AdminShell>
  );
}
