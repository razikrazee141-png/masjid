import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { listDigitalIds, listMembers } from "@/lib/data/people";
import { getPhase4State, syncMonthlyContributionsForMasjid } from "@/lib/demo/phase4-store";
import type { DemoContribution, DemoDonation } from "@/lib/demo/phase4-store";
import {
  getActiveDemoMasjid,
  getDemoClosedAccess,
  getDemoSession,
  getDemoState,
  type DemoCommitteeMember,
  type DemoHousehold,
} from "@/lib/demo/store";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";

/**
 * The family shown in the Jamaat app: the one the signed-in number belongs to.
 * In the local preview any other visitor sees a sample family, and `isSample` says so.
 */
export async function getMobileMember() {
  return isSupabaseConfigured() ? getSignedInMember() : getSampleMember();
}

async function getSignedInMember() {
  const context = await getTenantContext();
  if (!context) redirect("/login?next=/mobile");
  if (context.masjids.length === 0) redirect("/mobile/not-linked");

  const supabase = await createClient();
  const profileId = context.profile?.id ?? null;
  // Staff can read other families too, so ask for the row that is this person.
  const [{ data: own }, { data: headed }] = profileId
    ? await Promise.all([
        supabase
          .from("household_members")
          .select("household_id")
          .eq("profile_id", profileId)
          .order("created_at")
          .limit(1)
          .maybeSingle(),
        supabase
          .from("households")
          .select("id")
          .eq("head_profile_id", profileId)
          .order("created_at")
          .limit(1)
          .maybeSingle(),
      ])
    : [{ data: null }, { data: null }];
  const householdId: string | null = own?.household_id ?? headed?.id ?? null;

  const { data: household } = householdId
    ? await supabase.from("households").select("*").eq("id", householdId).maybeSingle()
    : { data: null };
  const masjid =
    context.masjids.find((m) => m.masjid.id === household?.masjid_id)?.masjid ??
    context.masjids[0].masjid;

  const [members, cards, dues, donations, committee] = await Promise.all([
    householdId ? listMembers(masjid.id, householdId) : [],
    householdId ? listDigitalIds(masjid.id, householdId) : [],
    householdId
      ? supabase
          .from("contributions")
          .select("*")
          .eq("household_id", householdId)
          .order("month_label", { ascending: false })
          .then((r) => (r.data ?? []) as DemoContribution[])
      : [],
    householdId
      ? supabase
          .from("donations")
          .select("*")
          .eq("household_id", householdId)
          .order("donated_on", { ascending: false })
          .then((r) => (r.data ?? []) as DemoDonation[])
      : [],
    supabase
      .from("committee_members")
      .select("*")
      .eq("masjid_id", masjid.id)
      .eq("is_active", true)
      .order("created_at")
      .then((r) => (r.data ?? []) as DemoCommitteeMember[]),
  ]);

  const me =
    members.find((m) => (m as { profile_id?: string | null }).profile_id === profileId) ??
    members.find((m) => m.is_head) ??
    null;

  return {
    masjid,
    household: household as DemoHousehold | null,
    members,
    me,
    name: me?.full_name ?? context.profile?.full_name ?? "Jamaat member",
    phone: context.phone ? `+${context.phone.replace(/^\+/, "")}` : null,
    isSample: false,
    idCard: me ? cards.find((d) => d.member_id === me.id) ?? null : null,
    dues,
    donations,
    committee,
  };
}

async function getSampleMember() {
  const state = getDemoState();
  const session = await getDemoSession();
  if (getDemoClosedAccess(session)) redirect("/mobile/not-linked");
  const phone = session?.phone ?? null;

  const byPhone = phone ? state.members.find((m) => m.phone === phone) : undefined;
  const ownHousehold = state.households.find(
    (h) => h.id === byPhone?.household_id || (phone !== null && h.phone === phone)
  );
  const activeMasjid = await getActiveDemoMasjid();
  const household =
    ownHousehold ?? state.households.find((h) => h.masjid_id === activeMasjid.id) ?? null;
  const masjid = state.masjids.find((m) => m.id === household?.masjid_id) ?? activeMasjid;

  const members = household ? state.members.filter((m) => m.household_id === household.id) : [];
  const me = byPhone ?? members.find((m) => m.is_head) ?? members[0] ?? null;

  syncMonthlyContributionsForMasjid(masjid.id);
  const finance = getPhase4State();

  return {
    masjid,
    household,
    members,
    me,
    name: me?.full_name ?? "Jamaat member",
    phone: me?.phone ?? household?.phone ?? null,
    isSample: !ownHousehold,
    idCard: me ? state.digitalIds.find((d) => d.member_id === me.id) ?? null : null,
    dues: finance.contributions
      .filter((c) => c.household_id === household?.id)
      .sort((a, b) => b.month_label.localeCompare(a.month_label)),
    donations: finance.donations.filter(
      (d) => household !== null && d.household_id === household.id
    ),
    committee: state.committee.filter((c) => c.masjid_id === masjid.id && c.is_active),
  };
}
