import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { effectivePermissions } from "@/lib/auth/access";
import { isSupabaseConfigured } from "@/lib/utils";
import type { Database } from "@/types/database";

type MasjidRow = Database["public"]["Tables"]["masjids"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export interface TenantContext {
  userId: string;
  phone: string | null;
  profile: ProfileRow | null;
  isPlatformAdmin: boolean;
  masjids: Array<{
    /** The user_masjid_roles row. */
    officeId: string;
    masjid: MasjidRow;
    roleCode: string;
    roleName: string;
    designation: string | null;
    responsibilities: string | null;
    permissions: string[];
  }>;
}

export const getTenantContext = cache(async (): Promise<TenantContext | null> => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Next.js answers identical reads in one page view from memory. A signal opts out, so the
  // second read below sees what claim_memberships just added.
  const loadMemberships = () =>
    supabase
      .from("user_masjid_roles")
      .select(
        "id, masjid_id, designation, responsibilities, role_id, custom_grant_permissions, custom_deny_permissions"
      )
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at")
      .abortSignal(new AbortController().signal);
  const loadProfile = () =>
    supabase
      .from("profiles")
      .select("*")
      .eq("auth_user_id", user.id)
      .abortSignal(new AbortController().signal)
      .maybeSingle();

  const [profileResult, { data: platformAdmin }, membershipResult] = await Promise.all([
    loadProfile(),
    supabase
      .from("platform_admins")
      .select("id, role, is_active")
      .eq("auth_user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
    loadMemberships(),
  ]);

  // A failed read must not look like having no masjid.
  const failed = profileResult.error ?? membershipResult.error;
  if (failed) throw new Error(`Could not load your account: ${failed.message}`);

  let profile = profileResult.data;
  let memberships = membershipResult.data;

  // Someone added after they signed in is linked on their next page view.
  if (memberships?.length === 0) {
    const { data: linked } = await supabase.rpc("claim_memberships");
    if (linked) {
      [{ data: profile }, { data: memberships }] = await Promise.all([
        loadProfile(),
        loadMemberships(),
      ]);
    }
  }

  const masjidIds = [...new Set((memberships ?? []).map((m) => m.masjid_id))];
  const roleIds = [...new Set((memberships ?? []).map((m) => m.role_id))];

  const [{ data: masjidRows }, { data: roleRows }] = await Promise.all([
    masjidIds.length > 0
      ? supabase.from("masjids").select("*").in("id", masjidIds)
      : Promise.resolve({ data: [] as MasjidRow[] }),
    roleIds.length > 0
      ? supabase.from("roles").select("id, code, name").in("id", roleIds)
      : Promise.resolve({ data: [] as Array<{ id: string; code: string; name: string }> }),
  ]);

  const masjidMap = new Map((masjidRows ?? []).map((m) => [m.id, m]));
  const roleMap = new Map((roleRows ?? []).map((r) => [r.id, r]));

  const masjids = (memberships ?? [])
    .map((membership) => {
      const masjid = masjidMap.get(membership.masjid_id);
      const role = roleMap.get(membership.role_id);
      if (!masjid || !role) return null;
      return {
        officeId: membership.id as string,
        masjid,
        roleCode: role.code,
        roleName: role.name,
        designation: membership.designation,
        responsibilities: membership.responsibilities,
        permissions: effectivePermissions(
          role.code,
          membership.custom_grant_permissions,
          membership.custom_deny_permissions
        ),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    // An office comes before plain membership when someone has both.
    .sort((x, y) => Number(x.roleCode === "jamaat_member") - Number(y.roleCode === "jamaat_member"));

  return {
    userId: user.id,
    phone: user.phone ?? null,
    profile,
    isPlatformAdmin: Boolean(platformAdmin),
    masjids,
  };
});
