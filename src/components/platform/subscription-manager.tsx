"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  cancelPaymentAction,
  recordPaymentAction,
  setSubscriptionAction,
} from "@/app/actions/platform";
import { saved } from "@/components/layout/save-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { PlanRow, Subscription, SubscriptionPayment } from "@/lib/data/platform";
import { formatDay } from "@/lib/format";
import { paidUntil, PAYMENT_METHODS, rupees, type PaymentMethod } from "@/lib/subscription";
import { today } from "@/lib/time";

const SELECT =
  "flex h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500";
const PERIODS = [1, 3, 6, 12];

interface Props {
  masjidId: string;
  plans: PlanRow[];
  subscription: Subscription | null;
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

/** What a plan costs for some months; a full year has its own price. */
function priceFor(plan: PlanRow | undefined, months: number): string {
  if (!plan) return "";
  return String(months === 12 ? plan.annual_price_inr : plan.monthly_price_inr * months);
}

function PaymentForm({ masjidId, plans, subscription, onDone }: Props & { onDone: () => void }) {
  const router = useRouter();
  const current = plans.find((p) => p.id === subscription?.planId);
  const firstPlan = current?.annual_price_inr ? current : plans.find((p) => p.annual_price_inr > 0) ?? plans[0];
  const [planId, setPlanId] = React.useState(firstPlan?.id ?? "");
  const [months, setMonths] = React.useState(12);
  const [amount, setAmount] = React.useState(priceFor(firstPlan, 12));
  const [until, setUntil] = React.useState(paidUntil(subscription?.end ?? null, 12));
  const [paidOn, setPaidOn] = React.useState(today());
  const [method, setMethod] = React.useState<PaymentMethod>("upi");
  const [reference, setReference] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  function choose(nextPlan: string, nextMonths: number) {
    setPlanId(nextPlan);
    setMonths(nextMonths);
    setAmount(priceFor(plans.find((p) => p.id === nextPlan), nextMonths));
    setUntil(paidUntil(subscription?.end ?? null, nextMonths));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await recordPaymentAction(masjidId, {
      plan_id: planId,
      amount: Number(amount),
      paid_on: paidOn,
      method,
      reference,
      until,
    });
    setLoading(false);
    if (!result.ok) return setError(result.error ?? "Could not save.");
    onDone();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-slate-50 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="pay-plan" label="Plan">
          <select id="pay-plan" className={SELECT} value={planId} onChange={(e) => choose(e.target.value, months)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pay-months" label="Paid for">
          <select
            id="pay-months"
            className={SELECT}
            value={months}
            onChange={(e) => choose(planId, Number(e.target.value))}
          >
            {PERIODS.map((n) => (
              <option key={n} value={n}>
                {n === 12 ? "1 year" : n === 1 ? "1 month" : `${n} months`}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pay-amount" label="Amount received (₹)">
          <Input
            id="pay-amount"
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </Field>
        <Field id="pay-method" label="Paid with">
          <select
            id="pay-method"
            className={SELECT}
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            {Object.entries(PAYMENT_METHODS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pay-date" label="Received on">
          <Input
            id="pay-date"
            type="date"
            max={today()}
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            required
          />
        </Field>
        <Field id="pay-until" label="Subscription runs until">
          <Input id="pay-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required />
        </Field>
      </div>
      <Field id="pay-reference" label="UPI reference or note (optional)">
        <Input id="pay-reference" maxLength={200} value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving…" : "Save payment"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ChangeForm({ masjidId, plans, subscription, onDone }: Props & { onDone: () => void }) {
  const router = useRouter();
  const [planId, setPlanId] = React.useState(subscription?.planId ?? plans[0]?.id ?? "");
  const [until, setUntil] = React.useState(subscription?.end ?? today());
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await setSubscriptionAction(masjidId, { plan_id: planId, until });
    setLoading(false);
    if (!result.ok) return setError(result.error ?? "Could not save.");
    onDone();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-slate-50 p-4">
      <p className="text-sm text-slate-600">For free months or a correction. No payment is recorded.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="change-plan" label="Plan">
          <select id="change-plan" className={SELECT} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="change-until" label="Runs until">
          <Input id="change-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving…" : "Save change"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function SubscriptionManager(props: Props) {
  const [open, setOpen] = React.useState<"payment" | "change" | null>(null);
  const close = () => setOpen(null);
  if (open === "payment") return <PaymentForm {...props} onDone={close} />;
  if (open === "change") return <ChangeForm {...props} onDone={close} />;
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => setOpen("payment")}>Record a payment</Button>
      <Button variant="outline" onClick={() => setOpen("change")}>
        Change plan or date
      </Button>
    </div>
  );
}

export function PaymentHistory({
  payments,
  plans,
}: {
  payments: SubscriptionPayment[];
  plans: PlanRow[];
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const newest = payments.find((p) => !p.cancelled_at)?.id;

  async function cancel(payment: SubscriptionPayment) {
    if (
      !window.confirm(
        `Cancel the payment of ${rupees(payment.amount_inr)}? The subscription goes back to what it was before. The payment stays on this list, marked as cancelled.`
      )
    ) {
      return;
    }
    setLoading(true);
    if (saved(await cancelPaymentAction(payment.id))) router.refresh();
    setLoading(false);
  }

  if (payments.length === 0) return <p className="text-sm text-slate-600">No payments recorded yet.</p>;
  return (
    <ul className="divide-y divide-slate-200">
      {payments.map((p) => (
        <li key={p.id} className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
          <div className="min-w-0 text-slate-600">
            <p className="font-semibold tabular-nums text-slate-900">
              <span className={p.cancelled_at ? "line-through" : undefined}>{rupees(p.amount_inr)}</span>{" "}
              {p.cancelled_at && <Badge>Cancelled</Badge>}
            </p>
            <p>
              {formatDay(p.paid_on)}, {PAYMENT_METHODS[p.method]}
            </p>
            <p>
              {plans.find((plan) => plan.id === p.plan_id)?.name}, until {formatDay(p.paid_until)}
            </p>
            {p.reference && <p className="break-words">{p.reference}</p>}
          </div>
          {p.id === newest && (
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => cancel(p)}>
              Cancel payment
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
