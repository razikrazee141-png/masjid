import { AdminShell } from "@/components/layout/admin-shell";
import { PropertiesManager } from "@/components/phase5/properties-manager";
import { requireSection } from "@/lib/auth/guard";
import { listMaintenance, listProperties } from "@/lib/data/services";

export default async function PropertiesPage() {
  const ctx = await requireSection("/dashboard/properties");
  const [properties, maintenance] = await Promise.all([
    listProperties(ctx.masjidId),
    listMaintenance(ctx.masjidId),
  ]);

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
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Property &amp; assets</h1>
        </div>
        <PropertiesManager properties={properties} maintenance={maintenance} />
      </div>
    </AdminShell>
  );
}
