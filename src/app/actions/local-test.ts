"use server";

import { getLocalTestAccount } from "@/lib/auth/local-test";
import { createClient } from "@/lib/supabase/server";

export async function localTestSignInAction(): Promise<{ ok: boolean; error?: string }> {
  const account = getLocalTestAccount();
  if (!account) return { ok: false, error: "Signing in without a code is off." };

  const supabase = await createClient();
  const sent = await supabase.auth.signInWithOtp({ phone: account.phone });
  if (sent.error) return { ok: false, error: sent.error.message };

  const { error } = await supabase.auth.verifyOtp({
    phone: account.phone,
    token: account.code,
    type: "sms",
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}
