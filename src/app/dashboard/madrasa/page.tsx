import { AdminShell } from "@/components/layout/admin-shell";
import { ResultsManager } from "@/components/madrasa/results-manager";
import { requireSection } from "@/lib/auth/guard";
import { canEditResults, listResults, listStudents } from "@/lib/data/madrasa";
import { today } from "@/lib/time";

export default async function MadrasaPage() {
  const ctx = await requireSection("/dashboard/madrasa");
  const canEdit = await canEditResults(ctx);
  const [results, students] = await Promise.all([
    listResults(ctx.masjidId),
    canEdit ? listStudents(ctx.masjidId) : [],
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
        <div>
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
            Madrasa results
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {canEdit
              ? "Families see their own children's results in the Jamaat app as soon as you save."
              : "You can view results. Only the Imam or Sadar Muallim can change them."}
          </p>
        </div>
        <ResultsManager results={results} students={students} canEdit={canEdit} today={today()} />
      </div>
    </AdminShell>
  );
}
