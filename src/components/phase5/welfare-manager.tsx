"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Plus, ShieldCheck } from "lucide-react";
import { addWelfareAction, setWelfareStatusAction } from "@/app/actions/phase5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoWelfare } from "@/lib/demo/phase5-store";

export function WelfareManager({ items }: { items: DemoWelfare[] }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [form, setForm] = React.useState({
    beneficiary_name: "",
    category: "Medical" as DemoWelfare["category"],
    requested_amount_inr: "",
    summary: "",
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addWelfareAction({
      ...form,
      requested_amount_inr: Number(form.requested_amount_inr),
    }))) return;
    setForm({ beneficiary_name: "", category: "Medical", requested_amount_inr: "", summary: "" });
    setShowAdd(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-gold-500/30 bg-gold-100/50 px-4 py-2.5 text-xs text-brand-900 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-gold-600 shrink-0" />
        Only people with the Sensitive Welfare permission can see these records.
      </div>

      <div className="flex justify-end">
        <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Assistance Request
        </Button>
      </div>

      {showAdd && (
        <Card className="border-brand-700/20">
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input placeholder="Case ID / Name *" value={form.beneficiary_name} onChange={(e) => setForm({ ...form, beneficiary_name: e.target.value })} required />
              <select className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DemoWelfare["category"] })}>
                <option value="Medical">Medical</option>
                <option value="Emergency">Emergency</option>
                <option value="Food Kit">Food Kit</option>
                <option value="Marriage Aid">Marriage Aid</option>
                <option value="Financial">Financial</option>
              </select>
              <Input type="number" min={0} placeholder="Amount (₹) *" value={form.requested_amount_inr} onChange={(e) => setForm({ ...form, requested_amount_inr: e.target.value })} required />
              <Input placeholder="Summary *" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required />
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit" variant="default">Save Case</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((w) => (
          <Card key={w.id}>
            <CardContent className="p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="gold" className="mb-1">{w.category}</Badge>
                  <h3 className="font-semibold text-brand-900">{w.beneficiary_name}</h3>
                </div>
                <Badge variant={w.status === "disbursed" || w.status === "approved" ? "success" : "warning"}>
                  {w.status}
                </Badge>
              </div>
              <p className="text-xs text-slate-600">{w.summary}</p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="font-bold text-brand-900">₹{w.requested_amount_inr.toLocaleString("en-IN")}</span>
                <div className="flex gap-1.5">
                  {w.status === "pending" && (
                    <Button size="sm" variant="default" onClick={async () => { saved(await setWelfareStatusAction(w.id, "approved")); router.refresh(); }}>Approve</Button>
                  )}
                  {w.status === "approved" && (
                    <Button size="sm" variant="outline" onClick={async () => { saved(await setWelfareStatusAction(w.id, "disbursed")); router.refresh(); }}>Mark Disbursed</Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
