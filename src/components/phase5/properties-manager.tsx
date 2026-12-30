"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Plus, Wrench } from "lucide-react";
import {
  addMaintenanceAction,
  addPropertyAction,
  cycleMaintenanceStatusAction,
} from "@/app/actions/phase5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoMaintenance, DemoProperty } from "@/lib/demo/phase5-store";

export function PropertiesManager({
  properties,
  maintenance,
}: {
  properties: DemoProperty[];
  maintenance: DemoMaintenance[];
}) {
  const router = useRouter();
  const [showProp, setShowProp] = React.useState(false);
  const [showMnt, setShowMnt] = React.useState(false);
  const [propForm, setPropForm] = React.useState({
    name: "",
    property_type: "Building" as DemoProperty["property_type"],
    location: "",
    valuation_inr: "",
  });
  const [mntForm, setMntForm] = React.useState({
    property_name: properties[0]?.name ?? "",
    issue: "",
    estimated_cost_inr: "",
  });

  async function submitProp(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addPropertyAction({ ...propForm, valuation_inr: Number(propForm.valuation_inr) }))) return;
    setPropForm({ name: "", property_type: "Building", location: "", valuation_inr: "" });
    setShowProp(false);
    router.refresh();
  }

  async function submitMnt(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addMaintenanceAction({
      ...mntForm,
      estimated_cost_inr: Number(mntForm.estimated_cost_inr),
    }))) return;
    setMntForm({ property_name: properties[0]?.name ?? "", issue: "", estimated_cost_inr: "" });
    setShowMnt(false);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base">Properties &amp; Assets ({properties.length})</CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowProp((v) => !v)}>
            <Plus className="h-4 w-4" />
            Add Property
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {showProp && (
            <form onSubmit={submitProp} className="space-y-2 rounded-lg bg-surface p-3 border border-slate-200">
              <Input placeholder="Property / Asset name *" value={propForm.name} onChange={(e) => setPropForm({ ...propForm, name: e.target.value })} required />
              <div className="grid grid-cols-2 gap-2">
                <select className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm" value={propForm.property_type} onChange={(e) => setPropForm({ ...propForm, property_type: e.target.value as DemoProperty["property_type"] })}>
                  <option value="Building">Building</option>
                  <option value="Land">Land</option>
                  <option value="Commercial Shop">Commercial Shop</option>
                  <option value="Equipment">Equipment</option>
                </select>
                <Input type="number" placeholder="Valuation ₹" value={propForm.valuation_inr} onChange={(e) => setPropForm({ ...propForm, valuation_inr: e.target.value })} required />
              </div>
              <Input placeholder="Location *" value={propForm.location} onChange={(e) => setPropForm({ ...propForm, location: e.target.value })} required />
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowProp(false)}>Cancel</Button>
                <Button type="submit" size="sm" variant="default">Save</Button>
              </div>
            </form>
          )}
          {properties.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm text-brand-900">{p.name}</h4>
                <Badge variant="gold">{p.property_type}</Badge>
              </div>
              <p className="text-xs text-slate-500">{p.location}</p>
              <p className="text-xs font-bold text-brand-900">
                Valuation: ₹{p.valuation_inr.toLocaleString("en-IN")}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Wrench className="h-4 w-4 text-gold-600" />
            Maintenance Requests ({maintenance.length})
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowMnt((v) => !v)}>
            <Plus className="h-4 w-4" />
            Log Issue
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {showMnt && (
            <form onSubmit={submitMnt} className="space-y-2 rounded-lg bg-surface p-3 border border-slate-200">
              <Input placeholder="Property *" value={mntForm.property_name} onChange={(e) => setMntForm({ ...mntForm, property_name: e.target.value })} required />
              <Input placeholder="Issue / repair needed *" value={mntForm.issue} onChange={(e) => setMntForm({ ...mntForm, issue: e.target.value })} required />
              <Input type="number" placeholder="Est. cost ₹ *" value={mntForm.estimated_cost_inr} onChange={(e) => setMntForm({ ...mntForm, estimated_cost_inr: e.target.value })} required />
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowMnt(false)}>Cancel</Button>
                <Button type="submit" size="sm" variant="default">Save</Button>
              </div>
            </form>
          )}
          {maintenance.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={async () => { saved(await cycleMaintenanceStatusAction(m.id)); router.refresh(); }}
              className="w-full text-left rounded-lg border border-slate-200 p-3.5 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer"
            >
              <div>
                <p className="font-semibold text-sm text-brand-900">{m.issue}</p>
                <p className="text-xs text-slate-500">
                  {m.property_name} · Est. ₹{m.estimated_cost_inr.toLocaleString("en-IN")}
                </p>
              </div>
              <Badge variant={m.status === "resolved" ? "success" : m.status === "in_progress" ? "gold" : "warning"}>
                {m.status.replace("_", " ")}
              </Badge>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
