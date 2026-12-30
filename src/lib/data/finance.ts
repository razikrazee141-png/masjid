import { callFunction, readAll } from "@/lib/data/db";
import {
  ensureMainFundForMasjid,
  getPhase4State,
  syncMonthlyContributionsForMasjid,
  type DemoContribution,
  type DemoDonation,
  type DemoExpense,
  type DemoFund,
  type DemoSalary,
} from "@/lib/demo/phase4-store";
import { createClient } from "@/lib/supabase/server";
import { currentMonth } from "@/lib/time";
import { isSupabaseConfigured } from "@/lib/utils";

interface FinanceRecords {
  funds: DemoFund[];
  donations: DemoDonation[];
  contributions: DemoContribution[];
  expenses: DemoExpense[];
  salaries: DemoSalary[];
}

const NOTHING: FinanceRecords = {
  funds: [],
  donations: [],
  contributions: [],
  expenses: [],
  salaries: [],
};

async function loadRecords(masjidId: string, month: string): Promise<FinanceRecords> {
  if (!isSupabaseConfigured()) {
    ensureMainFundForMasjid(masjidId);
    syncMonthlyContributionsForMasjid(masjidId, month);
    const state = getPhase4State();
    const here = (row: { masjid_id: string }) => row.masjid_id === masjidId;
    return {
      funds: state.funds.filter((f) => here(f) && f.is_active),
      donations: state.donations.filter(here),
      contributions: state.contributions.filter(here),
      expenses: state.expenses.filter(here),
      salaries: state.salaries.filter(here),
    };
  }

  // Families registered since the last visit get their due for this month.
  const synced = await callFunction<number>("sync_monthly_contributions", {
    p_masjid_id: masjidId,
    p_month: month,
  });
  if (!synced.ok) throw new Error(`Could not prepare this month's dues: ${synced.error}`);

  const supabase = await createClient();
  const table = <T>(name: string, orderBy: string) =>
    readAll<T>(name, (from, to) =>
      supabase
        .from(name)
        .select("*")
        .eq("masjid_id", masjidId)
        .order(orderBy, { ascending: false })
        .order("id")
        .range(from, to)
    );
  const [funds, donations, contributions, expenses, salaries] = await Promise.all([
    readAll<DemoFund>("funds", (from, to) =>
      supabase
        .from("funds")
        .select("*")
        .eq("masjid_id", masjidId)
        .eq("is_active", true)
        .order("is_main", { ascending: false })
        .order("created_at")
        .order("id")
        .range(from, to)
    ),
    table<DemoDonation>("donations", "donated_on"),
    readAll<DemoContribution>("dues", (from, to) =>
      supabase.rpc("list_contributions", { p_masjid_id: masjidId }).range(from, to)
    ),
    table<DemoExpense>("expenses", "spent_on"),
    table<DemoSalary>("salaries", "month_label"),
  ]);
  return {
    // Only a super admin can add funds.
    funds: funds.map((f) => ({
      ...f,
      created_by_role: f.is_main ? "System Default" : "Masjid Super Admin",
    })),
    donations,
    contributions,
    expenses,
    salaries,
  };
}

const total = (rows: Array<{ amount_inr: number }>) =>
  rows.reduce((sum, row) => sum + row.amount_inr, 0);

/** Everything the accounts screens show. People without finance access get empty accounts. */
export async function getFinance(
  ctx: { masjidId: string; permissions: readonly string[] },
  month: string = currentMonth()
) {
  const records = ctx.permissions.includes("finance.access")
    ? await loadRecords(ctx.masjidId, month)
    : NOTHING;
  const { funds, donations, contributions, expenses, salaries } = records;

  const mainFund: DemoFund = funds.find((f) => f.is_main) ?? {
    id: "",
    masjid_id: ctx.masjidId,
    code: "monthly_fund",
    name: "Monthly Fund",
    description: null,
    category: "monthly",
    is_main: true,
    is_mandatory: true,
    default_amount_inr: null,
    target_amount_inr: null,
    created_by_role: "System Default",
    created_at: "",
    is_active: true,
  };

  const monthlyContributions = contributions
    .filter((c) => c.month_label === month)
    .sort((a, b) =>
      a.status === b.status
        ? a.household_code.localeCompare(b.household_code, "en", { numeric: true })
        : a.status === "paid"
        ? 1
        : -1
    );
  const paidContributions = monthlyContributions.filter((c) => c.status === "paid");
  const pendingContributions = monthlyContributions.filter((c) => c.status !== "paid");
  const monthlyCollected = total(paidContributions);
  const monthlyPending = total(pendingContributions);
  const totalDonations = total(donations);
  const totalIncome = totalDonations + total(contributions.filter((c) => c.status === "paid"));
  const totalOutflow = total(expenses) + total(salaries.filter((s) => s.status === "paid"));

  return {
    ...records,
    monthLabel: month,
    mainFund,
    fundTotals: funds.map((fund) => ({
      fund,
      collected: fund.is_main
        ? monthlyCollected
        : total(donations.filter((d) => d.fund_id === fund.id)),
      pending: fund.is_main ? monthlyPending : 0,
    })),
    monthlyContributions,
    pendingContributions,
    paidContributions,
    monthlyCollected,
    monthlyPending,
    totalDonations,
    totalOutflow,
    netBalance: totalIncome - totalOutflow,
  };
}
