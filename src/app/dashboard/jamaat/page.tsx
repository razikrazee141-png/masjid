import { AdminShell } from "@/components/layout/admin-shell";
import { JamaatDirectory } from "@/components/phase2/jamaat-directory";
import { Badge } from "@/components/ui/badge";
import { requireSection } from "@/lib/auth/guard";
import { listDigitalIds, listHouseholds, listMembers } from "@/lib/data/people";

export default async function JamaatPage() {
  const ctx = await requireSection("/dashboard/jamaat");
  const [households, members, digitalIds] = await Promise.all([
    listHouseholds(ctx.masjidId),
    listMembers(ctx.masjidId),
    listDigitalIds(ctx.masjidId),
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
                Jamaat members
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Search registered members, filter students and job seekers, and generate printable QR Digital Jamaat ID cards.
            </p>
          </div>
          <Badge variant="gold">
            {members.length} Members · {digitalIds.length} ID Card(s)
          </Badge>
        </div>

        <JamaatDirectory
          masjidName={ctx.masjidName}
          masjidCode={ctx.masjidCode}
          members={members}
          households={households}
          digitalIds={digitalIds}
        />
      </div>
    </AdminShell>
  );
}
