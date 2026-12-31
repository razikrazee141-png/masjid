import type { ClosedReason } from "@/lib/auth/access";
import { getTenantContext } from "@/lib/auth/session";
import {
  getActiveDemoMasjid,
  getDemoClosedAccess,
  getDemoCommitteeRecord,
  getDemoSession,
  getDemoState,
  isDemoJamaatMember,
  ROLE_DEFAULT_PERMISSIONS,
} from "@/lib/demo/store";
import { isSupabaseConfigured } from "@/lib/utils";

export interface ShellContext {
  configured: boolean;
  signedIn: boolean;
  /** Set when the person has a role, but none that is open right now. */
  closed: { reason: ClosedReason; masjidName: string } | null;
  masjidId: string;
  masjidName: string;
  masjidCode: string | null;
  masjidLocation: string;
  masjidStatus: string;
  roleCode: string | null;
  permissions: string[];
  userRoleLabel: string;
  userName: string;
  userPhone: string | null;
  /** user_masjid_roles row of the office held; Supabase only. */
  officeId: string | null;
  responsibilities: string | null;
  termStart: string | null;
  termEnd: string | null;
  isPlatformAdmin: boolean;
  isSuperAdmin: boolean;
  masjidOptions: Array<{ id: string; name: string; code: string }>;
}

export async function getShellContext(): Promise<ShellContext> {
  const configured = isSupabaseConfigured();

  if (configured) {
    const context = await getTenantContext();
    const primary = context?.masjids[0] ?? null;
    // One person can hold several offices in the same masjid.
    const offices =
      context?.masjids.filter((m) => m.masjid.id === primary?.masjid.id) ?? [];
    const permissions = [...new Set(offices.flatMap((o) => o.permissions))];
    return {
      configured: true,
      signedIn: context !== null,
      closed: context?.closed ?? null,
      masjidId: primary?.masjid.id ?? "",
      masjidName: primary?.masjid.name ?? "NextGen Masjid Workspace",
      masjidCode: primary?.masjid.masjid_code ?? null,
      masjidLocation: primary?.masjid.village_town
        ? `${primary.masjid.village_town}, ${primary.masjid.district}`
        : "Register a Masjid to initialize tenant isolation",
      masjidStatus: primary?.masjid.status ?? "Not Onboarded",
      roleCode: primary?.roleCode ?? null,
      permissions,
      userRoleLabel: primary?.designation ?? primary?.roleName ?? "Signed in",
      userName: context?.profile?.full_name ?? context?.phone ?? "Administrator",
      userPhone: context?.profile?.phone ?? context?.phone ?? null,
      officeId: primary?.officeId ?? null,
      responsibilities: primary?.responsibilities ?? null,
      termStart: null,
      termEnd: null,
      isPlatformAdmin: context?.isPlatformAdmin ?? false,
      isSuperAdmin:
        (context?.isPlatformAdmin ?? false) ||
        offices.some((o) => o.roleCode === "masjid_super_admin"),
      masjidOptions:
        context?.masjids.map((m) => ({
          id: m.masjid.id,
          name: m.masjid.name,
          code: m.masjid.masjid_code,
        })) ?? [],
    };
  }

  const [demoSession, masjid] = await Promise.all([
    getDemoSession(),
    getActiveDemoMasjid(),
  ]);
  const demoState = getDemoState();
  const closed = getDemoClosedAccess(demoSession);
  const profile = demoSession ? demoState.profiles[demoSession.userId] : null;
  const office = getDemoCommitteeRecord(demoSession);
  const isMember = isDemoJamaatMember(demoSession);
  // Preview only: a number unknown to the masjid acts as the masjid's super admin.
  const isOwner = demoSession !== null && office === null && !isMember && closed === null;

  return {
    configured: false,
    signedIn: demoSession !== null,
    closed,
    masjidId: closed ? "" : masjid.id,
    masjidName: masjid.name,
    masjidCode: masjid.masjid_code,
    masjidLocation: `${masjid.village_town}, ${masjid.district}`,
    masjidStatus: masjid.status,
    roleCode: office?.role_code ?? (isOwner ? "masjid_super_admin" : isMember ? "jamaat_member" : null),
    permissions: office
      ? [...office.permissions]
      : isOwner
      ? [...ROLE_DEFAULT_PERMISSIONS.masjid_super_admin]
      : [],
    userRoleLabel: office?.designation ?? (isMember ? "Jamaat Member" : profile?.designation ?? "Masjid Super Admin"),
    userName: office?.full_name ?? profile?.full_name ?? demoSession?.phone ?? "Preview Admin",
    userPhone: demoSession?.phone ?? null,
    officeId: null,
    responsibilities: office?.responsibilities ?? null,
    termStart: office?.term_start ?? null,
    termEnd: office?.term_end ?? null,
    isPlatformAdmin: isOwner,
    isSuperAdmin: isOwner,
    masjidOptions: isOwner
      ? demoState.masjids.map((m) => ({ id: m.id, name: m.name, code: m.masjid_code }))
      : [{ id: masjid.id, name: masjid.name, code: masjid.masjid_code }],
  };
}
