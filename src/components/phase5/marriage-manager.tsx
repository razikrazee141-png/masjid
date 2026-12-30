"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { addMarriageAction, setMarriageStatusAction } from "@/app/actions/phase5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoMarriage } from "@/lib/demo/phase5-store";

export function MarriageManager({ items }: { items: DemoMarriage[] }) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [form, setForm] = React.useState({
    groom_name: "",
    bride_name: "",
    nikah_date: "2027-02-20",
    venue: "Masjid Main Hall",
    contact_phone: "",
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!saved(await addMarriageAction(form))) return;
    setForm({ groom_name: "", bride_name: "", nikah_date: "2027-02-20", venue: "Masjid Main Hall", contact_phone: "" });
    setShowAdd(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Nikah Enquiry
        </Button>
      </div>
      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Input placeholder="Groom name *" value={form.groom_name} onChange={(e) => setForm({ ...form, groom_name: e.target.value })} required />
              <Input placeholder="Bride name *" value={form.bride_name} onChange={(e) => setForm({ ...form, bride_name: e.target.value })} required />
              <Input type="date" value={form.nikah_date} onChange={(e) => setForm({ ...form, nikah_date: e.target.value })} required />
              <Input placeholder="Venue *" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} required />
              <Input placeholder="Contact phone *" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} required />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit" variant="default">Save</Button>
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
                <th className="px-4 py-3">Couple</th>
                <th className="px-4 py-3">Nikah Date</th>
                <th className="px-4 py-3">Venue</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-semibold text-brand-900">
                    {m.groom_name} &amp; {m.bride_name}
                    <div className="text-xs font-normal text-slate-500">{m.contact_phone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{m.nikah_date}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{m.venue}</td>
                  <td className="px-4 py-3">
                    <Badge variant={m.status === "approved" ? "success" : "warning"}>{m.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {m.status === "pending" && (
                      <Button size="sm" variant="default" onClick={async () => { saved(await setMarriageStatusAction(m.id, "approved")); router.refresh(); }}>
                        Confirm Nikah
                      </Button>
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
