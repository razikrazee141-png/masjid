import { AdminShell } from "@/components/layout/admin-shell";
import { CommitteeManager } from "@/components/phase2/committee-manager";
import { MeetingsTasksPanel } from "@/components/phase3/meetings-tasks-panel";
import { Badge } from "@/components/ui/badge";
import { requireSection } from "@/lib/auth/guard";
import { listMeetings, listTasks } from "@/lib/data/activities";
import { getCommittee, listLogins } from "@/lib/data/people";

export default async function CommitteePage() {
  const ctx = await requireSection("/dashboard/committee");
  const [{ committee, removed, invitations }, meetings, tasks, logins] = await Promise.all([
    getCommittee(ctx.masjidId),
    listMeetings(ctx.masjidId),
    listTasks(ctx.masjidId),
    listLogins(ctx.masjidId),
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
                Committee
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Manage committee members, designations, and fine-grained per-user access permissions.
            </p>
          </div>
          <Badge variant="gold">{committee.length} Committee Member(s)</Badge>
        </div>

        <CommitteeManager
          committee={committee}
          removed={removed}
          invitations={invitations}
          logins={logins}
          canManageUsers={ctx.permissions.includes("users.manage")}
          ownPhone={ctx.userPhone}
        />

        <div className="pt-4 border-t border-slate-200 space-y-2">
          <h2 className="text-lg font-bold text-brand-900">
            Committee Meetings, Minutes &amp; Tasks
          </h2>
          <p className="text-sm text-slate-600">
            Track meeting resolutions and click any task status badge to advance it.
          </p>
          <MeetingsTasksPanel meetings={meetings} tasks={tasks} />
        </div>
      </div>
    </AdminShell>
  );
}
