import { AdminShell } from "@/components/layout/admin-shell";
import { FinancialReports } from "@/components/phase4/financial-reports";
import { requireSection } from "@/lib/auth/guard";
import { getFinance } from "@/lib/data/finance";

export default async function ReportsPage() {
  const ctx = await requireSection("/dashboard/reports");
  const { donations, contributions, expenses, salaries } = await getFinance(ctx);

  const totalDonations = donations.reduce((s, d) => s + d.amount_inr, 0);
  const paidContrib = contributions
    .filter((c) => c.status === "paid")
    .reduce((s, c) => s + c.amount_inr, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount_inr, 0);
  const paidSalaries = salaries
    .filter((s) => s.status === "paid")
    .reduce((s, e) => s + e.amount_inr, 0);

  const byCat = new Map<string, number>();
  for (const d of donations) {
    const key = d.category.charAt(0).toUpperCase() + d.category.slice(1);
    byCat.set(key, (byCat.get(key) ?? 0) + d.amount_inr);
  }
  const incomeByCategory = [...byCat.entries()].map(([category, amount]) => ({
    category,
    amount,
  }));

  const summarySeries = [
    { name: "Donations", amount: totalDonations },
    { name: "Contributions", amount: paidContrib },
    { name: "Expenses", amount: totalExpenses },
    { name: "Salaries", amount: paidSalaries },
  ];

  const csvDonations = [
    "receipt_number,donor_name,category,amount_inr,payment_method,donated_on",
    ...donations.map(
      (d) =>
        `"${d.receipt_number}","${d.donor_name}",${d.category},${d.amount_inr},${d.payment_method},${d.donated_on}`
    ),
  ].join("\n");

  const csvExpenses = [
    "title,category,vendor,amount_inr,payment_method,spent_on",
    ...expenses.map(
      (e) =>
        `"${e.title}","${e.category}","${e.vendor ?? ""}",${e.amount_inr},${e.payment_method},${e.spent_on}`
    ),
  ].join("\n");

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
              <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
                Reports
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Visual summaries and CSV exports for Masjid accounts and audits.
            </p>
          </div>
        </div>

        <FinancialReports
          incomeByCategory={incomeByCategory}
          summarySeries={summarySeries}
          csvDonations={csvDonations}
          csvExpenses={csvExpenses}
        />
      </div>
    </AdminShell>
  );
}
