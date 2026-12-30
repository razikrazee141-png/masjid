"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { addScholarshipAction, setScholarshipStatusAction } from "@/app/actions/phase5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoScholarship } from "@/lib/demo/phase5-store";

export function EducationManager({ items }: { items: DemoScholarship[] }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [form, setForm] = React.useState({
    student_name: "",
    institution: "",
    course_level: "",
    academic_score: "",
    requested_amount_inr: "",
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addScholarshipAction({
      ...form,
      requested_amount_inr: Number(form.requested_amount_inr),
    }))) return;
    setForm({ student_name: "", institution: "", course_level: "", academic_score: "", requested_amount_inr: "" });
    setShowAdd(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Scholarship Application
        </Button>
      </div>

      {showAdd && (
        <Card className="border-brand-700/20">
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Input placeholder="Student name *" value={form.student_name} onChange={(e) => setForm({ ...form, student_name: e.target.value })} required />
              <Input placeholder="School / College *" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} required />
              <Input placeholder="Course / Class *" value={form.course_level} onChange={(e) => setForm({ ...form, course_level: e.target.value })} required />
              <Input placeholder="Score / CGPA *" value={form.academic_score} onChange={(e) => setForm({ ...form, academic_score: e.target.value })} required />
              <Input type="number" min={1} placeholder="Requested ₹ *" value={form.requested_amount_inr} onChange={(e) => setForm({ ...form, requested_amount_inr: e.target.value })} required />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit" variant="default">Submit</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-surface text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Institution</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-brand-900">{s.student_name}</div>
                    <div className="text-xs text-slate-500">{s.course_level}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.institution}</td>
                  <td className="px-4 py-3 text-xs font-medium text-brand-900">{s.academic_score}</td>
                  <td className="px-4 py-3 text-right font-semibold text-brand-900">₹{s.requested_amount_inr.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.status === "approved" ? "success" : s.status === "rejected" ? "danger" : "warning"}>{s.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {s.status === "pending" && (
                      <>
                        <Button size="sm" variant="default" onClick={async () => { saved(await setScholarshipStatusAction(s.id, "approved")); router.refresh(); }}>Approve</Button>
                        <Button size="sm" variant="outline" onClick={async () => { saved(await setScholarshipStatusAction(s.id, "rejected")); router.refresh(); }}>Reject</Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
