"use server";

import { revalidatePath } from "next/cache";
import { authorize, authorizeSuperAdmin } from "@/lib/auth/guard";
import { callFunction, describeError, insertRow, updateRow } from "@/lib/data/db";
import {
  ensureMainFundForMasjid,
  getPhase4State,
  nextReceiptNumber,
  syncMonthlyContributionsForMasjid,
} from "@/lib/demo/phase4-store";
import {
  createFundSchema,
  donationSchema,
  expenseSchema,
  salarySchema,
  updateMainFundAmountSchema,
  type CreateFundInput,
  type DonationInput,
  type ExpenseInput,
  type SalaryInput,
  type UpdateMainFundAmountInput,
} from "@/lib/validation/phase4";
import { createClient } from "@/lib/supabase/server";
import { currentMonth, today } from "@/lib/time";
import { isSupabaseConfigured } from "@/lib/utils";
import type { ActionResult } from "./onboarding";

function revalidateFinancePaths() {
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
}

export async function createFundAction(
  input: CreateFundInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorizeSuperAdmin();
  if (!auth.ok) return auth;

  const parsed = createFundSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid fund details.",
    };
  }

  const { masjidId } = auth.ctx;
  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  if (slug === "monthly_fund") {
    return {
      ok: false,
      error: "Monthly Fund is already the default main fund.",
    };
  }

  const row = {
    masjid_id: masjidId,
    code: `${slug || "fund"}_${Date.now().toString().slice(-4)}`,
    name: parsed.data.name,
    description: parsed.data.description || null,
    category: parsed.data.category,
    is_main: false,
    is_mandatory: false,
    default_amount_inr: null,
    target_amount_inr:
      parsed.data.target_amount_inr && parsed.data.target_amount_inr > 0
        ? parsed.data.target_amount_inr
        : null,
    is_active: true,
  };

  let id = `fund-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("funds", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase4State().funds.push({
      id,
      ...row,
      created_by_role: auth.ctx.userRoleLabel,
      created_at: new Date().toISOString(),
    });
  }

  revalidateFinancePaths();
  return { ok: true, data: { id } };
}

export async function deleteFundAction(fundId: string): Promise<ActionResult> {
  const auth = await authorizeSuperAdmin();
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("funds")
      .update({ is_active: false })
      .eq("id", fundId)
      .eq("masjid_id", auth.ctx.masjidId)
      .eq("is_main", false)
      .select("id");
    if (error) return { ok: false, error: describeError(error) };
    if (data.length === 0) return { ok: false, error: "This fund cannot be removed." };
    revalidateFinancePaths();
    return { ok: true };
  }

  const fund = getPhase4State().funds.find((f) => f.id === fundId);
  if (!fund) return { ok: false, error: "Fund not found." };
  if (fund.is_main) {
    return { ok: false, error: "Monthly Fund is the main fund and cannot be removed." };
  }

  fund.is_active = false;
  revalidateFinancePaths();
  return { ok: true };
}

export async function updateMainFundAmountAction(
  input: UpdateMainFundAmountInput
): Promise<ActionResult> {
  const auth = await authorizeSuperAdmin();
  if (!auth.ok) return auth;

  const parsed = updateMainFundAmountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid amount.",
    };
  }

  const { masjidId } = auth.ctx;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("funds")
      .update({ default_amount_inr: parsed.data.amount_inr })
      .eq("masjid_id", masjidId)
      .eq("is_main", true);
    if (error) return { ok: false, error: describeError(error) };

    if (parsed.data.update_pending) {
      const { error: duesError } = await supabase
        .from("contributions")
        .update({ amount_inr: parsed.data.amount_inr })
        .eq("masjid_id", masjidId)
        .eq("month_label", parsed.data.month_label)
        .eq("status", "pending");
      if (duesError) return { ok: false, error: describeError(duesError) };
    }
    revalidateFinancePaths();
    return { ok: true };
  }

  const state = getPhase4State();
  const mainFund = ensureMainFundForMasjid(masjidId);
  mainFund.default_amount_inr = parsed.data.amount_inr;

  if (parsed.data.update_pending) {
    syncMonthlyContributionsForMasjid(masjidId, parsed.data.month_label);
    for (const c of state.contributions) {
      if (
        c.masjid_id === masjidId &&
        c.month_label === parsed.data.month_label &&
        c.status === "pending"
      ) {
        c.amount_inr = parsed.data.amount_inr;
      }
    }
  }

  revalidateFinancePaths();
  return { ok: true };
}

export async function generateMonthlyDuesAction(
  monthLabel: string = currentMonth()
): Promise<ActionResult<{ count: number }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  const { masjidId } = auth.ctx;
  if (isSupabaseConfigured()) {
    const synced = await callFunction<number>("sync_monthly_contributions", {
      p_masjid_id: masjidId,
      p_month: monthLabel,
    });
    if (!synced.ok) return synced;
    revalidateFinancePaths();
    return { ok: true, data: { count: synced.data } };
  }

  const list = syncMonthlyContributionsForMasjid(masjidId, monthLabel);
  revalidateFinancePaths();
  return { ok: true, data: { count: list.length } };
}

async function recordReminders(ids: string[]) {
  const saved = await callFunction<
    Array<{ id: string; last_reminded_at: string; reminder_count: number }>
  >("record_reminders", { p_contribution_ids: ids });
  if (saved.ok) revalidateFinancePaths();
  return saved;
}

export async function recordWhatsappReminderAction(
  contributionId: string
): Promise<ActionResult<{ reminded_at: string; count: number }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const saved = await recordReminders([contributionId]);
    if (!saved.ok) return saved;
    const row = saved.data[0];
    if (!row) return { ok: false, error: "This due is already paid or was removed." };
    return { ok: true, data: { reminded_at: row.last_reminded_at, count: row.reminder_count } };
  }

  const state = getPhase4State();
  const item = state.contributions.find((c) => c.id === contributionId);
  if (!item) return { ok: false, error: "Contribution record not found." };

  const now = new Date().toISOString();
  item.last_reminded_at = now;
  item.reminder_count = (item.reminder_count ?? 0) + 1;

  revalidateFinancePaths();
  return { ok: true, data: { reminded_at: now, count: item.reminder_count } };
}

export async function recordBulkWhatsappReminderAction(
  contributionIds: string[]
): Promise<ActionResult<{ updated: number }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const saved = await recordReminders(contributionIds);
    return saved.ok ? { ok: true, data: { updated: saved.data.length } } : saved;
  }

  const state = getPhase4State();
  const now = new Date().toISOString();
  let updated = 0;

  for (const id of contributionIds) {
    const item = state.contributions.find((c) => c.id === id);
    if (item && item.status === "pending") {
      item.last_reminded_at = now;
      item.reminder_count = (item.reminder_count ?? 0) + 1;
      updated += 1;
    }
  }

  revalidateFinancePaths();
  return { ok: true, data: { updated } };
}

export async function createDonationAction(
  input: DonationInput
): Promise<ActionResult<{ id: string; receipt_number: string }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  const parsed = donationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid donation." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    household_id: parsed.data.household_id || null,
    donor_name: parsed.data.donor_name,
    category: parsed.data.category,
    amount_inr: parsed.data.amount_inr,
    payment_method: parsed.data.payment_method,
    donated_on: parsed.data.donated_on,
    notes: parsed.data.notes || null,
  };

  let id = `don-${Date.now()}`;
  let receipt_number: string;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    let fundId = parsed.data.fund_id || null;
    if (!fundId) {
      const { data: fund } = await supabase
        .from("funds")
        .select("id")
        .eq("masjid_id", masjidId)
        .eq("category", row.category)
        .eq("is_main", false)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      fundId = fund?.id ?? null;
    }
    // The database issues the receipt number in the same transaction.
    const { data, error } = await supabase
      .from("donations")
      .insert({ ...row, fund_id: fundId })
      .select("id, receipt_number")
      .single();
    if (error) return { ok: false, error: describeError(error) };
    id = data.id;
    receipt_number = data.receipt_number;
  } else {
    const state = getPhase4State();
    const fund = state.funds.find(
      (f) =>
        f.masjid_id === masjidId &&
        (parsed.data.fund_id
          ? f.id === parsed.data.fund_id
          : !f.is_main && f.is_active && f.category === row.category)
    );
    receipt_number = nextReceiptNumber();
    state.donations.unshift({ id, ...row, fund_id: fund?.id ?? null, receipt_number });
  }

  revalidateFinancePaths();
  return { ok: true, data: { id, receipt_number } };
}

export async function markContributionPaidAction(
  contributionId: string
): Promise<ActionResult<{ receipt_number: string }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // The database issues the receipt; a due that is already paid keeps its own.
    const { data, error } = await supabase
      .from("contributions")
      .update({ status: "paid" })
      .eq("id", contributionId)
      .eq("masjid_id", auth.ctx.masjidId)
      .select("receipt_number")
      .maybeSingle();
    if (error) return { ok: false, error: describeError(error) };
    if (!data) return { ok: false, error: "Contribution record not found." };
    revalidateFinancePaths();
    return { ok: true, data: { receipt_number: data.receipt_number } };
  }

  const state = getPhase4State();
  const item = state.contributions.find((c) => c.id === contributionId);
  if (!item) return { ok: false, error: "Contribution record not found." };

  item.status = "paid";
  item.paid_on = today();
  item.receipt_number = item.receipt_number ?? nextReceiptNumber();

  revalidateFinancePaths();
  return { ok: true, data: { receipt_number: item.receipt_number } };
}

export async function createExpenseAction(
  input: ExpenseInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid expense." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    title: parsed.data.title,
    category: parsed.data.category,
    vendor: parsed.data.vendor || null,
    amount_inr: parsed.data.amount_inr,
    payment_method: parsed.data.payment_method,
    spent_on: parsed.data.spent_on,
  };
  let id = `exp-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("expenses", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase4State().expenses.unshift({ id, ...row });
  }

  revalidateFinancePaths();
  return { ok: true, data: { id } };
}

export async function createSalaryAction(
  input: SalaryInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  const parsed = salarySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid salary record." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    staff_name: parsed.data.staff_name,
    designation: parsed.data.designation,
    month_label: parsed.data.month_label,
    amount_inr: parsed.data.amount_inr,
    status: "pending" as const,
    paid_on: null,
  };
  let id = `sal-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("salaries", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase4State().salaries.unshift({ id, ...row });
  }

  revalidateFinancePaths();
  return { ok: true, data: { id } };
}

export async function markSalaryPaidAction(salaryId: string): Promise<ActionResult> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const saved = await updateRow("salaries", auth.ctx.masjidId, salaryId, {
      status: "paid",
      paid_on: today(),
    });
    if (!saved.ok) return saved;
    revalidateFinancePaths();
    return { ok: true };
  }

  const state = getPhase4State();
  const item = state.salaries.find((s) => s.id === salaryId);
  if (!item) return { ok: false, error: "Salary record not found." };

  item.status = "paid";
  item.paid_on = today();

  revalidateFinancePaths();
  return { ok: true };
}
