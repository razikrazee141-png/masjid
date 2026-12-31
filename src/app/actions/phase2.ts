"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/guard";
import {
  addDemoCommitteeMember,
  addDemoHousehold,
  addDemoMember,
  issueDemoDigitalId,
  getDemoState,
  removeDemoMember,
  setDemoCommitteeAccess,
  toggleDemoCommitteePermission,
} from "@/lib/demo/store";
import {
  bulkHouseholdRowSchema,
  committeeMemberSchema,
  householdMemberSchema,
  householdSchema,
  type BulkHouseholdRowInput,
  type CommitteeMemberInput,
  type HouseholdInput,
  type HouseholdMemberInput,
} from "@/lib/validation/phase2";
import { callFunction, deleteRow, describeError, insertRow } from "@/lib/data/db";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, normalizePhoneE164 } from "@/lib/utils";
import type { ActionResult } from "./onboarding";

export async function createHouseholdAction(
  input: HouseholdInput
): Promise<ActionResult<{ id: string; household_code: string }>> {
  const auth = await authorize("households.manage");
  if (!auth.ok) return auth;

  const parsed = householdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid household data." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    head_of_family: parsed.data.head_of_family,
    phone: normalizePhoneE164(parsed.data.phone),
    address: parsed.data.address,
    ward_area: parsed.data.ward_area,
    occupation: parsed.data.occupation || null,
    education_summary: parsed.data.education_summary || null,
    employment_summary: parsed.data.employment_summary || null,
    status: parsed.data.status,
  };
  let hh: { id: string; household_code: string };
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // The database numbers the household and adds its head as the first member.
    const { data, error } = await supabase
      .from("households")
      .insert(row)
      .select("id, household_code")
      .single();
    if (error) return { ok: false, error: describeError(error) };
    hh = data;
  } else {
    hh = addDemoHousehold(row);
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/households");
  revalidatePath("/dashboard/jamaat");
  return { ok: true, data: { id: hh.id, household_code: hh.household_code } };
}

export async function bulkImportHouseholdsAction(
  rows: BulkHouseholdRowInput[]
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  const auth = await authorize("households.manage");
  if (!auth.ok) return auth;

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "No rows provided for import." };
  }

  const { masjidId } = auth.ctx;
  const valid: Parameters<typeof addDemoHousehold>[0][] = [];

  for (const row of rows.slice(0, 500)) {
    const parsed = bulkHouseholdRowSchema.safeParse(row);
    if (!parsed.success) continue;
    valid.push({
      masjid_id: masjidId,
      head_of_family: parsed.data.head_of_family,
      phone: normalizePhoneE164(parsed.data.phone),
      address: parsed.data.address,
      ward_area: parsed.data.ward_area,
      occupation: parsed.data.occupation || null,
      education_summary: parsed.data.education_summary || null,
      employment_summary: parsed.data.employment_summary || null,
      status: "active",
    });
  }

  if (isSupabaseConfigured()) {
    if (valid.length > 0) {
      const supabase = await createClient();
      // One statement: either every valid row is saved or none is.
      const { error } = await supabase.from("households").insert(valid);
      if (error) return { ok: false, error: describeError(error) };
    }
  } else {
    valid.forEach(addDemoHousehold);
  }
  const imported = valid.length;
  const skipped = rows.length - valid.length;

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/households");
  revalidatePath("/dashboard/jamaat");
  return { ok: true, data: { imported, skipped } };
}

export async function createHouseholdMemberAction(
  input: HouseholdMemberInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("households.manage");
  if (!auth.ok) return auth;

  const parsed = householdMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member data." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    household_id: parsed.data.household_id,
    full_name: parsed.data.full_name,
    relationship: parsed.data.relationship,
    gender: parsed.data.gender,
    date_of_birth: parsed.data.date_of_birth || null,
    phone: parsed.data.phone ? normalizePhoneE164(parsed.data.phone) : null,
    education_level: parsed.data.education_level || null,
    school_or_college: parsed.data.school_or_college || null,
    is_student: parsed.data.is_student,
    occupation: parsed.data.occupation || null,
    employment_status: parsed.data.employment_status,
    is_head: parsed.data.is_head,
  };

  let id: string;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("household_members", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    const member = addDemoMember(row);
    if (!member) return { ok: false, error: "Household not found." };
    id = member.id;
  }

  revalidatePath(`/dashboard/households/${parsed.data.household_id}`);
  revalidatePath("/dashboard/households");
  revalidatePath("/dashboard/jamaat");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function deleteHouseholdMemberAction(
  householdId: string,
  memberId: string
): Promise<ActionResult> {
  const auth = await authorize("households.manage");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const removed = await deleteRow("household_members", auth.ctx.masjidId, memberId);
    if (!removed.ok) return removed;
  } else {
    removeDemoMember(memberId);
  }
  revalidatePath(`/dashboard/households/${householdId}`);
  revalidatePath("/dashboard/households");
  revalidatePath("/dashboard/jamaat");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function createCommitteeMemberAction(
  input: CommitteeMemberInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("users.manage");
  if (!auth.ok) return auth;

  const parsed = committeeMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid committee member." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    full_name: parsed.data.full_name,
    phone: normalizePhoneE164(parsed.data.phone),
    role_code: parsed.data.role_code,
    designation: parsed.data.designation,
    responsibilities: parsed.data.responsibilities || null,
    term_start: parsed.data.term_start || null,
    term_end: parsed.data.term_end || null,
  };

  let id: string;
  if (isSupabaseConfigured()) {
    // Also creates the invitation that gives access when they first sign in.
    const saved = await callFunction<string>("add_committee_member", {
      p_masjid_id: row.masjid_id,
      p_full_name: row.full_name,
      p_phone: row.phone,
      p_role_code: row.role_code,
      p_designation: row.designation,
      p_responsibilities: row.responsibilities,
      p_term_start: row.term_start,
      p_term_end: row.term_end,
    });
    if (!saved.ok) return saved;
    id = saved.data;
  } else {
    id = addDemoCommitteeMember(row).id;
  }

  revalidatePath("/dashboard/committee");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function togglePermissionAction(
  committeeId: string,
  permissionCode: string
): Promise<ActionResult> {
  const auth = await authorize("users.manage");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const saved = await callFunction<boolean>("toggle_committee_permission", {
      p_committee_member_id: committeeId,
      p_permission: permissionCode,
    });
    if (!saved.ok) return saved;
  } else if (!toggleDemoCommitteePermission(committeeId, permissionCode)) {
    return { ok: false, error: "Committee member not found." };
  }
  revalidatePath("/dashboard/committee");
  return { ok: true };
}

/** Removes or restores a committee member, or changes the last day of their term. */
export async function setCommitteeAccessAction(
  committeeId: string,
  active: boolean,
  termEnd: string | null
): Promise<ActionResult> {
  const auth = await authorize("users.manage");
  if (!auth.ok) return auth;
  if (termEnd !== null && !/^\d{4}-\d{2}-\d{2}$/.test(termEnd)) {
    return { ok: false, error: "Choose a valid date." };
  }

  if (isSupabaseConfigured()) {
    const saved = await callFunction<null>("set_committee_access", {
      p_committee_member_id: committeeId,
      p_active: active,
      p_term_end: termEnd,
    });
    if (!saved.ok) return saved;
  } else {
    const member = getDemoState().committee.find((c) => c.id === committeeId);
    if (member && member.phone === auth.ctx.userPhone) {
      return { ok: false, error: "You cannot change your own access. Ask another admin." };
    }
    if (!setDemoCommitteeAccess(committeeId, active, termEnd)) {
      return { ok: false, error: "Committee member not found." };
    }
  }
  revalidatePath("/dashboard/committee");
  revalidatePath("/dashboard");
  revalidatePath("/mobile");
  return { ok: true };
}

export async function issueDigitalIdAction(
  memberId: string
): Promise<ActionResult<{ card_number: string }>> {
  const auth = await authorize("households.manage");
  if (!auth.ok) return auth;

  const { masjidId } = auth.ctx;
  let card: { household_id: string; card_number: string } | null;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const columns = "household_id, card_number";
    const { data: existing } = await supabase
      .from("digital_ids")
      .select(columns)
      .eq("member_id", memberId)
      .eq("masjid_id", masjidId)
      .eq("status", "active")
      .maybeSingle();
    card = existing;
    if (!card) {
      // The database fills in the household, card number and token.
      const { data, error } = await supabase
        .from("digital_ids")
        .insert({ masjid_id: masjidId, member_id: memberId })
        .select(columns)
        .single();
      if (error) return { ok: false, error: describeError(error) };
      card = data;
    }
  } else {
    card = issueDemoDigitalId(masjidId, memberId);
  }
  if (!card) return { ok: false, error: "Member not found." };
  revalidatePath("/dashboard/jamaat");
  revalidatePath(`/dashboard/households/${card.household_id}`);
  return {
    ok: true,
    data: { card_number: card.card_number },
  };
}
