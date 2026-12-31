import { effectivePermissions } from "@/lib/auth/access";
import { readAll } from "@/lib/data/db";
import {
  getDemoState,
  type DemoCommitteeMember,
  type DemoDigitalId,
  type DemoHousehold,
  type DemoHouseholdMember,
  type DemoInvitation,
} from "@/lib/demo/store";
import { getPhase3State } from "@/lib/demo/phase3-store";
import { getPhase5State } from "@/lib/demo/phase5-store";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";

export async function listHouseholds(masjidId: string): Promise<DemoHousehold[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().households.filter((h) => h.masjid_id === masjidId);
  }
  const supabase = await createClient();
  return readAll("households", (from, to) =>
    supabase
      .from("households")
      .select("*")
      .eq("masjid_id", masjidId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
}

export async function getHousehold(masjidId: string, id: string): Promise<DemoHousehold | null> {
  if (!isSupabaseConfigured()) {
    return (
      getDemoState().households.find((h) => h.id === id && h.masjid_id === masjidId) ?? null
    );
  }
  const supabase = await createClient();
  // An id that is not a uuid is an error here; either way there is no such household.
  const { data } = await supabase
    .from("households")
    .select("*")
    .eq("id", id)
    .eq("masjid_id", masjidId)
    .maybeSingle();
  return data;
}

export async function listMembers(
  masjidId: string,
  householdId?: string
): Promise<DemoHouseholdMember[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().members.filter(
      (m) => m.masjid_id === masjidId && (!householdId || m.household_id === householdId)
    );
  }
  const supabase = await createClient();
  const rows = await readAll<DemoHouseholdMember>("members", (from, to) => {
    let query = supabase.from("household_members").select("*").eq("masjid_id", masjidId);
    if (householdId) query = query.eq("household_id", householdId);
    return query.order("created_at").order("id").range(from, to);
  });
  return rows.map((m) => ({ ...m, gender: m.gender ?? "other" }));
}

export async function listDigitalIds(
  masjidId: string,
  householdId?: string
): Promise<DemoDigitalId[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().digitalIds.filter(
      (d) => d.masjid_id === masjidId && (!householdId || d.household_id === householdId)
    );
  }
  const supabase = await createClient();
  return readAll("digital IDs", (from, to) => {
    let query = supabase
      .from("digital_ids")
      .select("*")
      .eq("masjid_id", masjidId)
      .eq("status", "active");
    if (householdId) query = query.eq("household_id", householdId);
    return query.order("id").range(from, to);
  });
}

export interface LoginStatus {
  phone: string;
  /** False: made for a family, so it opens no committee role. */
  office: boolean;
  first_password: boolean;
}

/** Numbers that can sign in, or null on sample data, which has no logins. */
export async function listLogins(masjidId: string): Promise<LoginStatus[] | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  return readAll<LoginStatus>("logins", (from, to) =>
    supabase.rpc("list_logins", { p_masjid_id: masjidId }).range(from, to)
  );
}

interface AccessRow {
  id: string;
  role_id: string;
  custom_grant_permissions: string[];
  custom_deny_permissions: string[];
}
interface InvitationRow extends AccessRow {
  masjid_id: string;
  full_name: string;
  phone: string;
  designation: string | null;
  responsibilities: string | null;
  committee_member_id: string | null;
  created_at: string;
}

/** Office holders with the permissions each really has, and invitations still open. */
export async function getCommittee(
  masjidId: string
): Promise<{
  committee: DemoCommitteeMember[];
  removed: DemoCommitteeMember[];
  invitations: DemoInvitation[];
}> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    return {
      committee: state.committee.filter((c) => c.masjid_id === masjidId && c.is_active),
      removed: state.committee.filter((c) => c.masjid_id === masjidId && !c.is_active),
      invitations: state.invitations.filter((i) => i.masjid_id === masjidId),
    };
  }
  const supabase = await createClient();
  const [members, access, invitations, roles] = await Promise.all([
    readAll<DemoCommitteeMember & { user_masjid_role_id: string | null }>("committee", (from, to) =>
      supabase
        .from("committee_members")
        .select("*")
        .eq("masjid_id", masjidId)
        .order("created_at")
        .order("id")
        .range(from, to)
    ),
    readAll<AccessRow>("permissions", (from, to) =>
      supabase
        .from("user_masjid_roles")
        .select("id, role_id, custom_grant_permissions, custom_deny_permissions")
        .eq("masjid_id", masjidId)
        .order("id")
        .range(from, to)
    ),
    readAll<InvitationRow>("invitations", (from, to) =>
      supabase
        .from("committee_invitations")
        .select("*")
        .eq("masjid_id", masjidId)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
    ),
    readAll<{ id: string; code: string }>("roles", (from, to) =>
      supabase.from("roles").select("id, code").order("id").range(from, to)
    ),
  ]);

  const roleCode = new Map(roles.map((r) => [r.id, r.code]));
  const accessById = new Map(access.map((a) => [a.id, a]));
  const invitationByMember = new Map(invitations.map((i) => [i.committee_member_id, i]));

  return {
    removed: members.filter((m) => !m.is_active).map((m) => ({ ...m, permissions: [] })),
    committee: members.filter((m) => m.is_active).map((m) => {
      const held =
        (m.user_masjid_role_id && accessById.get(m.user_masjid_role_id)) ||
        invitationByMember.get(m.id);
      return {
        ...m,
        permissions: held
          ? effectivePermissions(
              roleCode.get(held.role_id) ?? m.role_code,
              held.custom_grant_permissions,
              held.custom_deny_permissions
            )
          : [],
      };
    }),
    invitations: invitations.map((i) => ({
      id: i.id,
      masjid_id: i.masjid_id,
      full_name: i.full_name,
      phone: i.phone,
      role_code: roleCode.get(i.role_id) ?? "committee_member",
      designation: i.designation ?? "",
      responsibilities: i.responsibilities,
      status: "pending",
      created_at: i.created_at,
    })),
  };
}

export async function getOfficeTerm(
  officeId: string | null
): Promise<{ start: string | null; end: string | null }> {
  if (!officeId) return { start: null, end: null };
  const supabase = await createClient();
  const { data } = await supabase
    .from("committee_members")
    .select("term_start, term_end")
    .eq("user_masjid_role_id", officeId)
    .eq("is_active", true)
    .order("term_end", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  return { start: data?.term_start ?? null, end: data?.term_end ?? null };
}

export interface CommunityCounts {
  households: number;
  members: number;
  students: number;
  employed: number;
  job_seekers: number;
  open_tasks: number;
  pending_scholarships: number;
  pending_welfare: number;
}

/** Totals only, so staff without the register can still see the size of the community. */
export async function getCommunityCounts(masjidId: string): Promise<CommunityCounts> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const services = getPhase5State();
    const members = state.members.filter((m) => m.masjid_id === masjidId);
    const here = (row: { masjid_id: string }) => row.masjid_id === masjidId;
    return {
      households: state.households.filter(here).length,
      members: members.length,
      students: members.filter((m) => m.is_student).length,
      employed: members.filter((m) =>
        ["employed", "self_employed"].includes(m.employment_status)
      ).length,
      job_seekers: members.filter((m) => m.employment_status === "unemployed").length,
      open_tasks: getPhase3State().tasks.filter((t) => here(t) && t.status !== "completed").length,
      pending_scholarships: services.scholarships.filter((s) => here(s) && s.status === "pending")
        .length,
      pending_welfare: services.welfare.filter((w) => here(w) && w.status === "pending").length,
    };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_counts", { p_masjid_id: masjidId });
  if (error) throw new Error(`Could not load community totals: ${error.message}`);
  return data[0] as CommunityCounts;
}
