import { AdminShell } from "@/components/layout/admin-shell";
import { EducationManager } from "@/components/phase5/education-manager";
import { requireSection } from "@/lib/auth/guard";
import { listScholarships } from "@/lib/data/services";

export default async function EducationPage() {
  const ctx = await requireSection("/dashboard/education");
  const items = await listScholarships(ctx.masjidId);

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
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Education</h1>
        </div>
        <EducationManager items={items} />
      </div>
    </AdminShell>
  );
}
