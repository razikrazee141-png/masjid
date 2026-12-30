"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  Layers,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  createDonationAction,
  createExpenseAction,
  createFundAction,
  createSalaryAction,
  deleteFundAction,
  generateMonthlyDuesAction,
  markContributionPaidAction,
  markSalaryPaidAction,
  recordWhatsappReminderAction,
  updateMainFundAmountAction,
} from "@/app/actions/phase4";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { today } from "@/lib/time";
import type {
  DemoContribution,
  DemoDonation,
  DemoExpense,
  DemoFund,
  DemoSalary,
  DonationCategory,
  PaymentMethod,
} from "@/lib/demo/phase4-store";
import {
  buildBalanceSummaryMessage,
  buildWhatsappReminderUrl,
} from "@/lib/whatsapp";
import { BulkWhatsappButton } from "@/components/whatsapp/bulk-whatsapp-modal";

interface FinanceManagerProps {
  masjidName: string;
  monthLabel: string;
  isSuperAdmin: boolean;
  initialTab?: TabKey;
  mainFund: DemoFund;
  fundTotals: Array<{ fund: DemoFund; collected: number; pending: number }>;
  donations: DemoDonation[];
  contributions: DemoContribution[];
  expenses: DemoExpense[];
  salaries: DemoSalary[];
}

type TabKey = "contributions" | "funds" | "donations" | "expenses" | "salaries";
type BalanceFilter = "all" | "pending" | "paid";

const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function FinanceManager({
  masjidName,
  monthLabel,
  isSuperAdmin,
  initialTab = "contributions",
  mainFund,
  fundTotals,
  donations,
  contributions,
  expenses,
  salaries,
}: FinanceManagerProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<TabKey>(initialTab);
  const [balanceFilter, setBalanceFilter] = React.useState<BalanceFilter>("all");
  const [showAdd, setShowAdd] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = React.useState(false);
  const [mainAmountInput, setMainAmountInput] = React.useState(
    String(mainFund.default_amount_inr ?? 500)
  );
  const [receipt, setReceipt] = React.useState<{
    receipt_number: string;
    name: string;
    category: string;
    amount: number;
    date: string;
    method: string;
  } | null>(null);

  const otherFunds = fundTotals.filter((ft) => !ft.fund.is_main);

  const [fundForm, setFundForm] = React.useState({
    name: "",
    description: "",
    category: "general" as DonationCategory,
    target_amount_inr: "",
  });

  const [donForm, setDonForm] = React.useState({
    donor_name: "",
    fund_id: otherFunds[0]?.fund.id ?? "",
    household_id: "",
    category: (otherFunds[0]?.fund.category === "monthly"
      ? "general"
      : otherFunds[0]?.fund.category ?? "general") as DonationCategory,
    amount_inr: "",
    payment_method: "upi" as PaymentMethod,
    donated_on: today(),
    notes: "",
  });

  const [expForm, setExpForm] = React.useState({
    title: "",
    category: "Maintenance",
    vendor: "",
    amount_inr: "",
    payment_method: "upi" as PaymentMethod,
    spent_on: today(),
  });

  const [salForm, setSalForm] = React.useState({
    staff_name: "",
    designation: "Muazzin",
    month_label: monthLabel,
    amount_inr: "",
  });

  const pendingContributions = contributions.filter((c) => c.status === "pending");
  const paidContributions = contributions.filter((c) => c.status === "paid");
  const totalMonthlyCollected = paidContributions.reduce((s, c) => s + c.amount_inr, 0);
  const totalMonthlyPending = pendingContributions.reduce((s, c) => s + c.amount_inr, 0);

  const visibleContributions =
    balanceFilter === "pending"
      ? pendingContributions
      : balanceFilter === "paid"
      ? paidContributions
      : contributions;

  async function submitFund(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await createFundAction({
      name: fundForm.name,
      description: fundForm.description,
      category: fundForm.category,
      target_amount_inr: fundForm.target_amount_inr
        ? Number(fundForm.target_amount_inr)
        : undefined,
    });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to create fund.");
      return;
    }
    setFundForm({ name: "", description: "", category: "general", target_amount_inr: "" });
    setShowAdd(false);
    router.refresh();
  }

  async function handleUpdateMainAmount(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await updateMainFundAmountAction({
      amount_inr: Number(mainAmountInput),
      month_label: monthLabel,
      update_pending: true,
    });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to update monthly fund amount.");
      return;
    }
    router.refresh();
  }

  async function submitDonation(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await createDonationAction({
      ...donForm,
      amount_inr: Number(donForm.amount_inr),
    });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to save donation.");
      return;
    }
    if (res.data) {
      setDonForm({
        donor_name: "",
        fund_id: otherFunds[0]?.fund.id ?? "",
    household_id: "",
        category: "general",
        amount_inr: "",
        payment_method: "upi",
        donated_on: today(),
        notes: "",
      });
      setShowAdd(false);
      router.refresh();
    }
  }

  async function submitExpense(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await createExpenseAction({
      ...expForm,
      amount_inr: Number(expForm.amount_inr),
    });
    setLoading(false);
    if (!res.ok) setErrorMsg(res.error ?? "Could not save the expense.");
    if (res.ok) {
      setExpForm({
        title: "",
        category: "Maintenance",
        vendor: "",
        amount_inr: "",
        payment_method: "upi",
        spent_on: today(),
      });
      setShowAdd(false);
      router.refresh();
    }
  }

  async function submitSalary(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await createSalaryAction({
      ...salForm,
      amount_inr: Number(salForm.amount_inr),
    });
    setLoading(false);
    if (!res.ok) setErrorMsg(res.error ?? "Could not save the salary.");
    if (res.ok) {
      setSalForm({ staff_name: "", designation: "Muazzin", month_label: monthLabel, amount_inr: "" });
      setShowAdd(false);
      router.refresh();
    }
  }

  async function handleWhatsappReminder(c: DemoContribution) {
    if (!c.phone) return;
    const url = buildWhatsappReminderUrl({
      phone: c.phone,
      masjidName,
      memberName: c.head_of_family,
      householdCode: c.household_code,
      fundName: mainFund.name,
      monthLabel: c.month_label,
      amountInr: c.amount_inr,
    });
    window.open(url, "_blank", "noopener,noreferrer");
    saved(await recordWhatsappReminderAction(c.id));
    router.refresh();
  }

  async function handleCopyBalanceList() {
    const text = buildBalanceSummaryMessage({
      masjidName,
      fundName: mainFund.name,
      monthLabel,
      pendingItems: pendingContributions,
      totalPending: totalMonthlyPending,
      totalCollected: totalMonthlyCollected,
    });
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 gap-1">
          {(
            [
              { id: "contributions", label: `Monthly Fund (${pendingContributions.length} due)` },
              { id: "funds", label: "Funds" },
              { id: "donations", label: "Donations" },
              { id: "expenses", label: "Expenses" },
              { id: "salaries", label: "Salaries" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setShowAdd(false);
                setErrorMsg(null);
              }}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? "bg-brand-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "contributions" && (
            <>
              <BulkWhatsappButton
                label="Remind all due"
                variant="outline"
                className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                masjidName={masjidName}
                fundName={mainFund.name}
                monthLabel={monthLabel}
                defaultAudience="pending"
                defaultPreset="monthly_due"
                recipients={contributions.map((c) => ({
                  id: c.id,
                  contributionId: c.id,
                  name: c.head_of_family,
                  householdCode: c.household_code,
                  phone: c.phone,
                  status: c.status,
                  amountInr: c.amount_inr,
                  monthLabel: c.month_label,
                }))}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  setLoading(true);
                  saved(await generateMonthlyDuesAction(monthLabel));
                  setLoading(false);
                  router.refresh();
                }}
                disabled={loading}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh list
              </Button>
              <Button variant="default" size="sm" onClick={handleCopyBalanceList}>
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied for WhatsApp
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy list
                  </>
                )}
              </Button>
            </>
          )}

          {tab === "funds" &&
            (isSuperAdmin ? (
              <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
                <Plus className="h-4 w-4" />
                Add Other Fund
              </Button>
            ) : (
              <Badge variant="neutral">Only Super Admin can add funds</Badge>
            ))}

          {(tab === "donations" || tab === "expenses" || tab === "salaries") && (
            <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
              <Plus className="h-4 w-4" />
              Add{" "}
              {tab === "donations"
                ? "Donation"
                : tab === "expenses"
                ? "Expense"
                : "Salary"}
            </Button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3">
            <div className="rounded-2xl border border-gold-500/40 bg-white overflow-hidden shadow-2xl">
              <div className="islamic-pattern-dark px-5 py-4 text-white flex items-center justify-between">
                <MasjidLogo tone="light" showText={false} />
                <div className="text-right">
                  <p className="text-xs font-bold tracking-wider text-gold-400">
                    OFFICIAL RECEIPT
                  </p>
                  <p className="text-sm font-semibold">{masjidName}</p>
                </div>
              </div>
              <div className="p-6 space-y-4 text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-xs text-slate-500">Receipt No.</span>
                  <span className="font-mono font-bold text-brand-900">
                    {receipt.receipt_number}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Received From</span>
                  <span className="font-semibold text-brand-900">{receipt.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Fund / Category</span>
                  <Badge variant="gold" className="capitalize">
                    {receipt.category}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Date / Mode</span>
                  <span className="text-xs font-medium text-slate-700 capitalize">
                    {receipt.date} · {receipt.method.replace("_", " ")}
                  </span>
                </div>
                <div className="rounded-xl bg-surface p-4 flex items-center justify-between border border-slate-200">
                  <span className="text-xs font-semibold text-slate-600">
                    Total Amount
                  </span>
                  <span className="text-2xl font-bold text-brand-900">
                    {fmt(receipt.amount)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" className="bg-white" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
              <Button variant="default" size="sm" onClick={() => setReceipt(null)}>
                <X className="h-4 w-4" />
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add Fund Form (Super Admin Only) */}
      {showAdd && tab === "funds" && isSuperAdmin && (
        <Card className="border-gold-500/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gold-600" />
              Add Other Fund (Super Admin)
            </CardTitle>
            <CardDescription>
              Monthly Fund is the main mandatory fund. Create additional optional funds here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitFund} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label>Fund Name *</Label>
                <Input
                  placeholder="e.g. Ramadan Iftar Fund"
                  value={fundForm.name}
                  onChange={(e) => setFundForm({ ...fundForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={fundForm.category}
                  onChange={(e) =>
                    setFundForm({ ...fundForm, category: e.target.value as DonationCategory })
                  }
                >
                  <option value="general">General</option>
                  <option value="zakat">Zakat</option>
                  <option value="sadaqah">Sadaqah</option>
                  <option value="ramadan">Ramadan</option>
                  <option value="building">Building</option>
                  <option value="education">Education</option>
                  <option value="welfare">Welfare</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Target Amount (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Optional"
                  value={fundForm.target_amount_inr}
                  onChange={(e) =>
                    setFundForm({ ...fundForm, target_amount_inr: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Input
                  placeholder="Purpose of this fund"
                  value={fundForm.description}
                  onChange={(e) => setFundForm({ ...fundForm, description: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  Create Fund
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Add Donation Form */}
      {showAdd && tab === "donations" && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Record Other Fund Donation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitDonation} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label>Donor Name *</Label>
                <Input
                  value={donForm.donor_name}
                  onChange={(e) => setDonForm({ ...donForm, donor_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="don-household">Registered family</Label>
                <select
                  id="don-household"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={donForm.household_id}
                  onChange={(e) => {
                    const family = contributions.find((c) => c.household_id === e.target.value);
                    setDonForm({
                      ...donForm,
                      household_id: e.target.value,
                      donor_name: family?.head_of_family ?? donForm.donor_name,
                    });
                  }}
                >
                  <option value="">Not registered</option>
                  {contributions.map((c) => (
                    <option key={c.household_id} value={c.household_id}>
                      {c.household_code} · {c.head_of_family}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Fund</Label>
                <select
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={donForm.fund_id}
                  onChange={(e) => {
                    const selected = otherFunds.find((ft) => ft.fund.id === e.target.value);
                    const cat =
                      selected && selected.fund.category !== "monthly"
                        ? selected.fund.category
                        : "general";
                    setDonForm({ ...donForm, fund_id: e.target.value, category: cat });
                  }}
                >
                  {otherFunds.map(({ fund }) => (
                    <option key={fund.id} value={fund.id}>
                      {fund.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={donForm.amount_inr}
                  onChange={(e) => setDonForm({ ...donForm, amount_inr: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Payment Method</Label>
                <select
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={donForm.payment_method}
                  onChange={(e) =>
                    setDonForm({ ...donForm, payment_method: e.target.value as PaymentMethod })
                  }
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={donForm.donated_on}
                  onChange={(e) => setDonForm({ ...donForm, donated_on: e.target.value })}
                  required
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  Save &amp; Generate Receipt
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showAdd && tab === "expenses" && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Record Expense</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitExpense} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label>Title *</Label>
                <Input
                  value={expForm.title}
                  onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Category *</Label>
                <Input
                  value={expForm.category}
                  onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={expForm.amount_inr}
                  onChange={(e) => setExpForm({ ...expForm, amount_inr: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Vendor</Label>
                <Input
                  value={expForm.vendor}
                  onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={expForm.spent_on}
                  onChange={(e) => setExpForm({ ...expForm, spent_on: e.target.value })}
                  required
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  Save Expense
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showAdd && tab === "salaries" && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Add Salary Entry</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitSalary} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                placeholder="Staff name *"
                value={salForm.staff_name}
                onChange={(e) => setSalForm({ ...salForm, staff_name: e.target.value })}
                required
              />
              <Input
                placeholder="Designation *"
                value={salForm.designation}
                onChange={(e) => setSalForm({ ...salForm, designation: e.target.value })}
                required
              />
              <Input
                type="number"
                min={1}
                placeholder="Amount (₹) *"
                value={salForm.amount_inr}
                onChange={(e) => setSalForm({ ...salForm, amount_inr: e.target.value })}
                required
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  Save
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Monthly Fund Balance List View */}
      {tab === "contributions" && (
        <Card className="min-w-0">
          <CardHeader className="pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  {mainFund.name} dues, {monthLabel}
                </CardTitle>
                <CardDescription className="mt-1">
                  {fmt(mainFund.default_amount_inr ?? 500)} a month from each of{" "}
                  {contributions.length} households · Collected:{" "}
                  <strong className="text-emerald-700">{fmt(totalMonthlyCollected)}</strong> ·
                  Still due:{" "}
                  <strong className="text-amber-700">{fmt(totalMonthlyPending)}</strong>
                </CardDescription>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-surface p-0.5 text-xs">
                {(
                  [
                    { id: "all", label: `All (${contributions.length})` },
                    { id: "pending", label: `Pending (${pendingContributions.length})` },
                    { id: "paid", label: `Paid (${paidContributions.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBalanceFilter(f.id)}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      balanceFilter === f.id
                        ? "bg-white text-brand-900 shadow-xs"
                        : "text-slate-600 hover:text-brand-900"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-surface text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Member / Household</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleContributions.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-900">{c.head_of_family}</div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="whitespace-nowrap">{c.household_code} · {c.phone || "No phone"}</span>
                        {c.reminder_count > 0 && (
                          <Badge variant="neutral" className="text-xs">
                            Reminded {c.reminder_count}x
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-brand-900">
                      {fmt(c.amount_inr)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={c.status === "paid" ? "success" : "warning"}>
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {c.status === "paid" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setReceipt({
                                receipt_number: c.receipt_number ?? "RCP",
                                name: c.head_of_family,
                                category: mainFund.name,
                                amount: c.amount_inr,
                                date: c.paid_on ?? c.month_label,
                                method: "cash",
                              })
                            }
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            {c.receipt_number}
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!c.phone}
                              onClick={() => handleWhatsappReminder(c)}
                              className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Remind
                            </Button>
                            <Button
                              size="sm"
                              variant="default"
                              onClick={async () => {
                                saved(await markContributionPaidAction(c.id));
                                router.refresh();
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark paid
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Funds Management View */}
      {tab === "funds" && (
        <div className="space-y-4">
          {/* Main Fund Highlight Card */}
          <Card className="border-gold-500/50 bg-gold-500/5">
            <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-gold-600" />
                  <h3 className="text-base font-bold text-brand-900">{mainFund.name}</h3>
                  <Badge variant="gold">Main Fund · Mandatory</Badge>
                </div>
                <p className="text-xs text-slate-600">{mainFund.description}</p>
                <p className="text-xs font-medium text-slate-700 pt-1">
                  Collected ({monthLabel}):{" "}
                  <span className="text-emerald-700 font-bold">
                    {fmt(totalMonthlyCollected)}
                  </span>{" "}
                  · Pending Balance:{" "}
                  <span className="text-amber-700 font-bold">
                    {fmt(totalMonthlyPending)}
                  </span>
                </p>
              </div>

              {isSuperAdmin ? (
                <form
                  onSubmit={handleUpdateMainAmount}
                  className="flex flex-wrap items-end gap-2"
                >
                  <div className="space-y-1">
                    <Label className="text-xs">Monthly Amount / Member (₹)</Label>
                    <Input
                      type="number"
                      min={1}
                      className="w-36 bg-white"
                      value={mainAmountInput}
                      onChange={(e) => setMainAmountInput(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" variant="default" size="sm" disabled={loading}>
                    Update Pending Dues
                  </Button>
                </form>
              ) : (
                <div className="text-right">
                  <p className="text-xs text-slate-500">Monthly Amount</p>
                  <p className="text-lg font-bold text-brand-900">
                    {fmt(mainFund.default_amount_inr ?? 500)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Other Funds Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherFunds.map(({ fund, collected }) => {
              const targetPct =
                fund.target_amount_inr && fund.target_amount_inr > 0
                  ? Math.min(100, Math.round((collected / fund.target_amount_inr) * 100))
                  : null;
              return (
                <Card key={fund.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm">{fund.name}</CardTitle>
                        <CardDescription className="capitalize text-xs">
                          {fund.category} · Added by {fund.created_by_role}
                        </CardDescription>
                      </div>
                      {isSuperAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 h-8 w-8 p-0"
                          onClick={async () => {
                            saved(await deleteFundAction(fund.id));
                            router.refresh();
                          }}
                          title="Remove fund"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {fund.description && (
                      <p className="text-xs text-slate-600">{fund.description}</p>
                    )}
                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-xs text-slate-500">Collected</span>
                      <span className="text-lg font-bold text-emerald-700">
                        {fmt(collected)}
                      </span>
                    </div>
                    {targetPct !== null && fund.target_amount_inr && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gold-500"
                            style={{ width: `${targetPct}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500 text-right">
                          {targetPct}% of {fmt(fund.target_amount_inr)}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Donations / Expenses / Salaries Tables */}
      {(tab === "donations" || tab === "expenses" || tab === "salaries") && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {tab === "donations" && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-surface text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Donor</th>
                    <th className="px-4 py-3">Fund / Category</th>
                    <th className="px-4 py-3">Date / Mode</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {donations.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-900">
                        {d.receipt_number}
                      </td>
                      <td className="px-4 py-3 font-medium text-brand-900">{d.donor_name}</td>
                      <td className="px-4 py-3">
                        <Badge variant="gold" className="capitalize">
                          {otherFunds.find((ft) => ft.fund.id === d.fund_id)?.fund.name ??
                            d.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 capitalize">
                        {d.donated_on} · {d.payment_method.replace("_", " ")}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {fmt(d.amount_inr)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setReceipt({
                              receipt_number: d.receipt_number,
                              name: d.donor_name,
                              category:
                                otherFunds.find((ft) => ft.fund.id === d.fund_id)?.fund
                                  .name ?? d.category,
                              amount: d.amount_inr,
                              date: d.donated_on,
                              method: d.payment_method,
                            })
                          }
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Receipt
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "expenses" && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-surface text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Expense</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-4 py-3 font-medium text-brand-900">{ex.title}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{ex.category}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{ex.vendor ?? "—"}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{ex.spent_on}</td>
                      <td className="px-4 py-3 text-right font-bold text-red-700">
                        {fmt(ex.amount_inr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "salaries" && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-surface text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Staff Name</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Salary</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {salaries.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-semibold text-brand-900">{s.staff_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.designation}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{s.month_label}</td>
                      <td className="px-4 py-3 text-right font-semibold text-brand-900">
                        {fmt(s.amount_inr)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.status === "paid" ? (
                          <Badge variant="success">Paid</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={async () => {
                              saved(await markSalaryPaidAction(s.id));
                              router.refresh();
                            }}
                          >
                            Pay Now
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
