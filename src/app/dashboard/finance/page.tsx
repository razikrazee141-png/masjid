import { AdminShell } from "@/components/layout/admin-shell";
import { FinanceManager } from "@/components/phase4/finance-manager";
import { requireSection } from "@/lib/auth/guard";
import { getFinance } from "@/lib/data/finance";

interface FinancePageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function FinancePage({ searchParams }: FinancePageProps) {
  const [ctx, params] = await Promise.all([requireSection("/dashboard/finance"), searchParams]);
  const summary = await getFinance(ctx);
  const { donations, expenses, salaries } = summary;

  const validTabs = ["contributions", "funds", "donations", "expenses", "salaries"] as const;
  const initialTab = validTabs.includes(params.tab as (typeof validTabs)[number])
    ? (params.tab as (typeof validTabs)[number])
    : "contributions";

  return (
    <AdminShell
      masjidName={ctx.masjidName}
      masjidCode={ctx.masjidCode}
      userRoleLabel={ctx.userRoleLabel}
      userName={ctx.userName}
      isPlatformAdmin={ctx.isPlatformAdmin}
      permissions={ctx.permissions}
      masjidOptions={ctx.masjidOptions}
      supabaseConfigured={ctx.configured}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">Accounts</h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Monthly dues, donations, expenses and salaries.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 lg:grid-cols-4">
          {[
            { label: "Dues collected", value: summary.monthlyCollected, tone: "text-emerald-700" },
            { label: "Dues outstanding", value: summary.monthlyPending, tone: "text-amber-700" },
            { label: "Expenses and salaries", value: summary.totalOutflow, tone: "text-slate-900" },
            { label: "Net balance", value: summary.netBalance, tone: "text-brand-900" },
          ].map((s) => (
            <div key={s.label} className="bg-white p-4 sm:p-5">
              <p className="text-sm text-slate-600">{s.label}</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${s.tone}`}>
                ₹{s.value.toLocaleString("en-IN")}
              </p>
            </div>
          ))}
        </div>

        <FinanceManager
          masjidName={ctx.masjidName}
          monthLabel={summary.monthLabel}
          isSuperAdmin={ctx.isSuperAdmin}
          initialTab={initialTab}
          mainFund={summary.mainFund}
          fundTotals={summary.fundTotals}
          donations={donations}
          contributions={summary.monthlyContributions}
          expenses={expenses}
          salaries={salaries}
        />
      </div>
    </AdminShell>
  );
}
