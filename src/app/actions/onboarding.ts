"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/guard";
import { describeError } from "@/lib/data/db";
import { getShellContext } from "@/lib/auth/shell-context";
import { createClient } from "@/lib/supabase/server";
import {
  addDemoInvitation,
  clearDemoSession,
  createDemoMasjid,
  getDemoSession,
  isDemoAllowed,
  setDemoSession,
  updateDemoMasjidStatus,
  upsertDemoProfile,
} from "@/lib/demo/store";
import {
  adminProfileSchema,
  committeeInviteSchema,
  masjidRegistrationSchema,
  phoneSchema,
  type AdminProfileInput,
  type CommitteeInviteInput,
  type MasjidRegistrationInput,
} from "@/lib/validation/phase1";
import {
  generateMasjidCode,
  isSupabaseConfigured,
  normalizePhoneE164,
  slugify,
} from "@/lib/utils";
import type { MasjidStatus } from "@/types/database";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** Sample-data preview only: there is no code to check. Real accounts always use one. */
export async function demoSignInAction(
  phone: string
): Promise<ActionResult<{ phone: string }>> {
  if (isSupabaseConfigured()) {
    return { ok: false, error: "Demo login is disabled when Supabase is connected." };
  }

  const parsedPhone = phoneSchema.safeParse(phone);
  if (!parsedPhone.success) {
    return { ok: false, error: parsedPhone.error.issues[0]?.message ?? "Invalid phone number." };
  }

  if (!isDemoAllowed()) {
    return { ok: false, error: "Sign-in is not set up on this site yet." };
  }

  const normalized = normalizePhoneE164(parsedPhone.data);
  await setDemoSession({
    userId: `demo-user-${normalized.replace(/\D/g, "")}`,
    phone: normalized,
  });

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
  revalidatePath("/platform");
  return { ok: true, data: { phone: normalized } };
}

/** Accepts committee invitations and links the family registered under the verified number. */
export async function completeSignInAction(): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_memberships");
  return error ? { ok: false, error: describeError(error) } : { ok: true };
}

export async function demoSignOutAction(): Promise<ActionResult> {
  await clearDemoSession();
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  revalidatePath("/platform");
  return { ok: true };
}

export async function createMasjidAction(
  input: MasjidRegistrationInput
): Promise<ActionResult<{ id: string; masjid_code: string; slug: string }>> {
  const parsed = masjidRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid Masjid details.",
    };
  }

  const masjidCode = generateMasjidCode(parsed.data.name, parsed.data.village_town);
  const baseSlug = slugify(`${parsed.data.name}-${parsed.data.village_town}`);
  const slug = `${baseSlug}-${masjidCode.slice(-4).toLowerCase()}`;

  if (!isSupabaseConfigured()) {
    const demoSession = await getDemoSession();
    const row = createDemoMasjid({
      masjid_code: masjidCode,
      name: parsed.data.name,
      slug,
      address: parsed.data.address,
      village_town: parsed.data.village_town,
      district: parsed.data.district,
      state: parsed.data.state,
      pin_code: parsed.data.pin_code,
      contact_number: normalizePhoneE164(parsed.data.contact_number),
      email: parsed.data.email || null,
      registration_number: parsed.data.registration_number || null,
      registration_details: parsed.data.registration_details || null,
      default_language: parsed.data.default_language,
      created_by: demoSession?.userId ?? "demo-user-guest",
    });

    revalidatePath("/onboarding");
    revalidatePath("/dashboard");
    revalidatePath("/platform");
    return {
      ok: true,
      data: { id: row.id, masjid_code: row.masjid_code, slug: row.slug },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Please verify your mobile number first." };
  }

  const { data, error } = await supabase
    .from("masjids")
    .insert({
      masjid_code: masjidCode,
      name: parsed.data.name,
      slug,
      address: parsed.data.address,
      village_town: parsed.data.village_town,
      district: parsed.data.district,
      state: parsed.data.state,
      pin_code: parsed.data.pin_code,
      contact_number: normalizePhoneE164(parsed.data.contact_number),
      email: parsed.data.email || null,
      registration_number: parsed.data.registration_number || null,
      registration_details: parsed.data.registration_details || null,
      default_language: parsed.data.default_language,
      status: "pending",
      created_by: user.id,
    })
    .select("id, masjid_code, slug")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error ? describeError(error) : "Could not create Masjid profile.",
    };
  }

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

export async function upsertAdminProfileAction(
  input: AdminProfileInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = adminProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile details.",
    };
  }

  const normalizedPhone = normalizePhoneE164(parsed.data.phone);

  if (!isSupabaseConfigured()) {
    const demoSession = await getDemoSession();
    const row = upsertDemoProfile({
      auth_user_id: demoSession?.userId ?? "demo-user-guest",
      full_name: parsed.data.full_name,
      phone: normalizedPhone,
      designation: parsed.data.designation,
      address: parsed.data.address || null,
      preferred_language: parsed.data.preferred_language,
    });
    revalidatePath("/onboarding");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: row.id } };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Authentication required." };
  }

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.full_name,
        phone: normalizedPhone,
        designation: parsed.data.designation,
        address: parsed.data.address || null,
        preferred_language: parsed.data.preferred_language,
      })
      .eq("id", existing.id)
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, error: error ? describeError(error) : "Failed to update profile." };
    }
    revalidatePath("/onboarding");
    revalidatePath("/dashboard");
    return { ok: true, data };
  }

  const { data, error } = await supabase
    .from("profiles")
    .insert({
      auth_user_id: user.id,
      full_name: parsed.data.full_name,
      phone: normalizedPhone,
      designation: parsed.data.designation,
      address: parsed.data.address || null,
      preferred_language: parsed.data.preferred_language,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error ? describeError(error) : "Failed to create profile." };
  }

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

export async function inviteCommitteeMemberAction(
  masjidId: string,
  input: CommitteeInviteInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = committeeInviteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid committee member details.",
    };
  }

  if (!isSupabaseConfigured()) {
    const auth = await authorize("users.manage");
    if (!auth.ok) return auth;
    if (auth.ctx.masjidId !== masjidId) {
      return { ok: false, error: "You can only invite people to your own masjid." };
    }
    const row = addDemoInvitation({
      masjid_id: masjidId,
      full_name: parsed.data.full_name,
      phone: normalizePhoneE164(parsed.data.phone),
      role_code: parsed.data.role_code,
      designation: parsed.data.designation,
      responsibilities: parsed.data.responsibilities || null,
    });
    revalidatePath("/onboarding");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: row.id } };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Authentication required." };
  }

  // Puts them on the committee list and creates the invitation that gives access on first sign-in.
  const { data: committeeMemberId, error } = await supabase.rpc("add_committee_member", {
    p_masjid_id: masjidId,
    p_full_name: parsed.data.full_name,
    p_phone: normalizePhoneE164(parsed.data.phone),
    p_role_code: parsed.data.role_code,
    p_designation: parsed.data.designation,
    p_responsibilities: parsed.data.responsibilities || null,
    p_term_start: null,
    p_term_end: null,
  });
  if (error) return { ok: false, error: describeError(error) };

  await supabase.from("audit_logs").insert({
    masjid_id: masjidId,
    actor_user_id: user.id,
    action: "committee.invitation_created",
    entity_type: "committee_members",
    entity_id: committeeMemberId,
    metadata: { role_code: parsed.data.role_code, designation: parsed.data.designation },
  });

  revalidatePath("/onboarding");
  return { ok: true, data: { id: committeeMemberId } };
}

export async function updateMasjidStatusAction(
  masjidId: string,
  status: MasjidStatus
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    if (!(await getShellContext()).isPlatformAdmin) {
      return { ok: false, error: "Platform administrator access required." };
    }
    const ok = updateDemoMasjidStatus(masjidId, status);
    if (!ok) return { ok: false, error: "Masjid not found in preview store." };
    revalidatePath("/platform");
    revalidatePath("/dashboard");
    return { ok: true };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Authentication required." };
  }

  // Verify server-side that caller is an active platform admin (RLS also enforces this).
  const { data: admin } = await supabase
    .from("platform_admins")
    .select("id")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!admin) {
    return { ok: false, error: "Platform administrator access required." };
  }

  const { error } = await supabase
    .from("masjids")
    .update({
      status,
      approved_by: status === "active" ? user.id : undefined,
      approved_at: status === "active" ? new Date().toISOString() : undefined,
    })
    .eq("id", masjidId);

  if (error) {
    return { ok: false, error: describeError(error) };
  }

  await supabase.from("audit_logs").insert({
    masjid_id: masjidId,
    actor_user_id: user.id,
    action: `platform.masjid_status_${status}`,
    entity_type: "masjids",
    entity_id: masjidId,
    metadata: { status },
  });

  revalidatePath("/platform");
  return { ok: true };
}
