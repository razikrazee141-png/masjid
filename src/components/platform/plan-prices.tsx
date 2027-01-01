"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { savePlanAction } from "@/app/actions/platform";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { PlanRow } from "@/lib/data/platform";
import { rupees } from "@/lib/subscription";

function PlanForm({ plan, onDone }: { plan: PlanRow; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = React.useState(plan.name);
  const [monthly, setMonthly] = React.useState(String(plan.monthly_price_inr));
  const [yearly, setYearly] = React.useState(String(plan.annual_price_inr));
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const result = await savePlanAction(plan.id, {
      name,
      monthly_price_inr: Number(monthly),
      annual_price_inr: Number(yearly),
    });
    setLoading(false);
    if (!result.ok) return setError(result.error ?? "Could not save.");
    onDone();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`name-${plan.id}`}>Plan name</Label>
        <Input id={`name-${plan.id}`} value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`monthly-${plan.id}`}>₹ per month</Label>
          <Input
            id={`monthly-${plan.id}`}
            type="number"
            min={0}
            value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`yearly-${plan.id}`}>₹ per year</Label>
          <Input
            id={`yearly-${plan.id}`}
            type="number"
            min={0}
            value={yearly}
            onChange={(e) => setYearly(e.target.value)}
            required
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Saving…" : "Save"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function PlanPrices({ plans }: { plans: PlanRow[] }) {
  const [editing, setEditing] = React.useState<string | null>(null);
  return (
    <ul className="divide-y divide-slate-200">
      {plans.map((plan) => (
        <li key={plan.id} className="py-3 first:pt-0 last:pb-0">
          {editing === plan.id ? (
            <PlanForm plan={plan} onDone={() => setEditing(null)} />
          ) : (
            <div className="flex items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{plan.name}</p>
                <p className="text-slate-600">
                  {plan.monthly_price_inr || plan.annual_price_inr
                    ? `${rupees(plan.monthly_price_inr)} a month, ${rupees(plan.annual_price_inr)} a year`
                    : "Free"}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditing(plan.id)}>
                Edit<span className="sr-only"> {plan.name}</span>
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
