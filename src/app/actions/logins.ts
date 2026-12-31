"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/guard";
import { getShellContext } from "@/lib/auth/shell-context";
import { callFunction } from "@/lib/data/db";
import { isSupabaseConfigured, normalizePhoneE164 } from "@/lib/utils";
import { phoneSchema } from "@/lib/validation/phase1";

type LoginResult = { ok: true; phone: string; password: string } | { ok: false; error: string };

/** Easy to read out: no letters or digits that look alike. About 49 bits. */
function firstPassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const part = () => Array.from({ length: 5 }, () => chars[randomInt(chars.length)]).join("");
  return `${part()}-${part()}`;
}

async function issue(masjidId: string | null, phone: string): Promise<LoginResult> {
  const parsed = phoneSchema.safeParse(phone);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid mobile number." };
  }
  const number = normalizePhoneE164(parsed.data);
  const password = firstPassword();
  const saved = await callFunction<null>("issue_login", {
    p_masjid_id: masjidId,
    p_phone: number,
    p_password: password,
  });
  return saved.ok ? { ok: true, phone: number, password } : saved;
}

/** Creates a login, or replaces its password. The database decides whose the caller may touch. */
export async function issueLoginAction(phone: string): Promise<LoginResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Sample data needs no logins." };
  const auth = await authorize("users.manage", "households.manage");
  if (!auth.ok) return auth;
  const result = await issue(auth.ctx.masjidId, phone);
  if (result.ok) {
    revalidatePath("/dashboard/committee");
    revalidatePath("/dashboard/households");
  }
  return result;
}

/** For the platform admin: someone who will register a masjid, or who is locked out. */
export async function issuePlatformLoginAction(phone: string): Promise<LoginResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Sample data needs no logins." };
  if (!(await getShellContext()).isPlatformAdmin) {
    return { ok: false, error: "Your role does not allow this." };
  }
  return issue(null, phone);
}
