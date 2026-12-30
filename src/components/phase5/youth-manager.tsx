"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { addJobSeekerAction } from "@/app/actions/phase5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoJobSeeker } from "@/lib/demo/phase5-store";

export function YouthManager({ items }: { items: DemoJobSeeker[] }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [form, setForm] = React.useState({
    candidate_name: "",
    qualification: "",
    skills: "",
    phone: "",
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addJobSeekerAction(form))) return;
    setForm({ candidate_name: "", qualification: "", skills: "", phone: "" });
    setShowAdd(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          Register Job Seeker
        </Button>
      </div>
      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input placeholder="Full name *" value={form.candidate_name} onChange={(e) => setForm({ ...form, candidate_name: e.target.value })} required />
              <Input placeholder="Qualification *" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} required />
              <Input placeholder="Skills *" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} required />
              <Input placeholder="Mobile *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit" variant="default">Save</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((j) => (
          <Card key={j.id}>
            <CardContent className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-brand-900">{j.candidate_name}</h3>
                <Badge variant={j.employment_status === "seeking" ? "warning" : "gold"} className="capitalize">
                  {j.employment_status}
                </Badge>
              </div>
              <p className="text-xs font-medium text-slate-700">{j.qualification}</p>
              <p className="text-xs text-slate-600">Skills: {j.skills}</p>
              <p className="text-xs text-slate-500">{j.phone}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
