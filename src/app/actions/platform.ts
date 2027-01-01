"use server";

import { revalidatePath } from "next/cache";
import { callFunction, describeError } from "@/lib/data/db";
import {
  findLogin,
  getSamplePlatform,
  isPlatformAdmin,
  listPlans,
  type PlatformPerson,
} from "@/lib/data/platform";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/time";
import { isSupabaseConfigured, normalizePhoneE164 } from "@/lib/utils";
import { phoneSchema } from "@/lib/validation/phase1";
import {
  paymentSchema,
  planSchema,
  subscriptionSchema,
  type PaymentInput,
  type PlanInput,
  type SubscriptionInput,
} from "@/lib/validation/platform";
import type { ActionResult } from "./onboarding";

const REFUSED = { ok: false as const, error: "Your role does not allow this." };

function done(): ActionResult {
  revalidatePath("/platform", "layout");
  revalidatePath("/dashboard");
  return { ok: true };
}

async function call(name: string, args: Record<string, unknown>): Promise<ActionResult> {
  const result = await callFunction<null>(name, args);
  return result.ok ? done() : result;
}

/** Records money received outside the app and moves the end date. */
export async function recordPaymentAction(
  masjidId: string,
  input: PaymentInput
): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return REFUSED;
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }
  const p = parsed.data;
  if (isSupabaseConfigured()) {
    return call("record_subscription_payment", {
      p_masjid_id: masjidId,
      p_plan_id: p.plan_id,
      p_amount: p.amount,
      p_paid_on: p.paid_on,
      p_method: p.method,
      p_reference: p.reference,
      p_until: p.until,
    });
  }

  const store = getSamplePlatform();
  const before = store.subscriptions[masjidId] ?? null;
  if (p.paid_on > today()) return { ok: false, error: "The payment date cannot be in the future." };
  if (p.until < p.paid_on || (before && p.until < before.end)) {
    return { ok: false, error: "A payment cannot shorten the time a masjid already has." };
  }
  store.payments.unshift({
    id: `payment-${Date.now()}`,
    masjid_id: masjidId,
    plan_id: p.plan_id,
    amount_inr: p.amount,
    paid_on: p.paid_on,
    method: p.method,
    reference: p.reference || null,
    paid_until: p.until,
    cancelled_at: null,
    created_at: new Date().toISOString(),
    before,
  });
  store.subscriptions[masjidId] = {
    planId: p.plan_id,
    end: p.until,
    trial: p.plan_id === "plan-free-trial",
  };
  return done();
}

/** Takes back the newest payment of a masjid. It stays on the list, marked as cancelled. */
export async function cancelPaymentAction(paymentId: string): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return REFUSED;
  if (isSupabaseConfigured()) {
    return call("cancel_subscription_payment", { p_payment_id: paymentId });
  }
  const store = getSamplePlatform();
  const payment = store.payments.find((p) => p.id === paymentId && !p.cancelled_at);
  if (!payment) return { ok: false, error: "This payment was not found, or is already cancelled." };
  const newest = store.payments.find((p) => p.masjid_id === payment.masjid_id && !p.cancelled_at);
  if (newest !== payment) return { ok: false, error: "Cancel the newest payment first." };
  payment.cancelled_at = new Date().toISOString();
  const now = store.subscriptions[payment.masjid_id];
  if (now?.planId === payment.plan_id && now.end === payment.paid_until) {
    store.subscriptions[payment.masjid_id] = payment.before;
  }
  return done();
}

/** Changes the plan or last day without a payment. */
export async function setSubscriptionAction(
  masjidId: string,
  input: SubscriptionInput
): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return REFUSED;
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }
  const { plan_id, until } = parsed.data;
  if (isSupabaseConfigured()) {
    return call("set_subscription", { p_masjid_id: masjidId, p_plan_id: plan_id, p_until: until });
  }
  getSamplePlatform().subscriptions[masjidId] = {
    planId: plan_id,
    end: until,
    trial: plan_id === "plan-free-trial",
  };
  return done();
}

export async function savePlanAction(planId: string, input: PlanInput): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return REFUSED;
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("subscription_plans")
      .update(parsed.data)
      .eq("id", planId)
      .select("id");
    if (error) return { ok: false, error: describeError(error) };
    if (data.length === 0) return { ok: false, error: "Plan not found." };
  } else {
    const plan = (await listPlans()).find((p) => p.id === planId);
    if (!plan) return { ok: false, error: "Plan not found." };
    Object.assign(plan, parsed.data);
  }
  return done();
}

export async function findLoginAction(
  phone: string
): Promise<{ ok: true; phone: string; person: PlatformPerson | null } | { ok: false; error: string }> {
  if (!(await isPlatformAdmin())) return REFUSED;
  const parsed = phoneSchema.safeParse(phone);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid mobile number." };
  }
  const number = normalizePhoneE164(parsed.data);
  return { ok: true, phone: number, person: await findLogin(number) };
}

export async function dismissPasswordRequestAction(userId: string): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return REFUSED;
  if (isSupabaseConfigured()) return call("dismiss_password_request", { p_user_id: userId });
  delete getSamplePlatform().requests[userId];
  return done();
}

/** Open to everyone. The answer is the same whether or not the number has a login. */
export async function requestPasswordAction(phone: string): Promise<ActionResult> {
  const parsed = phoneSchema.safeParse(phone);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid mobile number." };
  }
  if (!isSupabaseConfigured()) return { ok: true };
  const result = await callFunction<null>("request_password", {
    p_phone: normalizePhoneE164(parsed.data),
  });
  return result.ok ? { ok: true } : result;
}
