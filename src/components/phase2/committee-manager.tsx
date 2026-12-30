"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Check, Plus, ShieldCheck, UserCheck } from "lucide-react";
import {
  createCommitteeMemberAction,
  togglePermissionAction,
} from "@/app/actions/phase2";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ALL_PERMISSIONS } from "@/lib/demo/constants";
import type { DemoCommitteeMember, DemoInvitation } from "@/lib/demo/store";

interface CommitteeManagerProps {
  committee: DemoCommitteeMember[];
  invitations: DemoInvitation[];
  canManageUsers: boolean;
}

export function CommitteeManager({ committee, invitations, canManageUsers }: CommitteeManagerProps) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string>(committee[0]?.id ?? "");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    full_name: "",
    phone: "",
    role_code: "committee_member" as
      | "masjid_super_admin"
      | "president"
      | "secretary"
      | "treasurer"
      | "imam"
      | "education_coordinator"
      | "welfare_coordinator"
      | "committee_member",
    designation: "Committee Member",
    responsibilities: "",
    term_start: "2026-01-01",
    term_end: "2028-12-31",
  });

  const selectedMember = committee.find((c) => c.id === selectedId) ?? committee[0] ?? null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await createCommitteeMemberAction(form);
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? "Could not add committee member.");
      return;
    }

    setSelectedId(res.data.id);
    setForm({
      full_name: "",
      phone: "",
      role_code: "committee_member",
      designation: "Committee Member",
      responsibilities: "",
      term_start: "2026-01-01",
      term_end: "2028-12-31",
    });
    setShowAdd(false);
    router.refresh();
  }

  async function handleToggle(permissionCode: string) {
    if (!selectedMember) return;
    setLoading(true);
    saved(await togglePermissionAction(selectedMember.id, permissionCode));
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Assign roles and customize granular permissions per committee member.
        </p>
        <Button variant="default" size="sm" disabled={!canManageUsers} onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          Add Committee Member
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {showAdd && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Register Committee Member</CardTitle>
            <CardDescription>
              Default permissions for the selected role are assigned automatically and can be customized below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="com-name">Full Name *</Label>
                <Input
                  id="com-name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="com-phone">Mobile Number *</Label>
                <Input
                  id="com-phone"
                  type="tel"
                  placeholder="+91 98450 00199"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="com-role">Role</Label>
                <select
                  id="com-role"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.role_code}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role_code: e.target.value as typeof form.role_code,
                    })
                  }
                >
                  <option value="president">Masjid President / Mutawalli</option>
                  <option value="secretary">Secretary</option>
                  <option value="treasurer">Treasurer</option>
                  <option value="imam">Imam</option>
                  <option value="education_coordinator">Education Coordinator</option>
                  <option value="welfare_coordinator">Welfare Coordinator</option>
                  <option value="committee_member">Committee Member</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="com-desig">Designation *</Label>
                <Input
                  id="com-desig"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="com-resp">Assigned Responsibilities</Label>
                <Input
                  id="com-resp"
                  value={form.responsibilities}
                  onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  Save Member
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Committee Member List */}
        <div className="lg:col-span-2 space-y-2.5">
          {committee.map((m) => {
            const isSelected = selectedMember?.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-gold-500 bg-white shadow-sm ring-1 ring-gold-500/40"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-brand-900">{m.full_name}</div>
                    <div className="text-xs text-slate-500">{m.phone}</div>
                  </div>
                  <Badge variant={isSelected ? "gold" : "neutral"}>{m.designation}</Badge>
                </div>
                {m.responsibilities && (
                  <p className="mt-2 text-xs text-slate-600 line-clamp-2">
                    {m.responsibilities}
                  </p>
                )}
                <p className="mt-2 text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {m.permissions.length} permission(s) granted
                </p>
              </button>
            );
          })}

          {invitations.length > 0 && (
            <div className="pt-3 space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                Pending OTP Invitations ({invitations.length})
              </p>
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs flex items-center justify-between"
                >
                  <span className="font-medium text-brand-900">{inv.full_name}</span>
                  <Badge variant="warning">{inv.designation}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Permissions Matrix */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-gold-600" />
                  {selectedMember?.full_name ?? "Select a member"}
                </CardTitle>
                <CardDescription>
                  Turn individual permissions on or off for this person.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!selectedMember ? (
              <p className="text-sm text-slate-500">Select a committee member to configure access.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {ALL_PERMISSIONS.map((perm) => {
                  const granted = selectedMember.permissions.includes(perm.code);
                  return (
                    <button
                      key={perm.code}
                      type="button"
                      disabled={!canManageUsers || loading}
                      onClick={() => handleToggle(perm.code)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        granted
                          ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                          : "border-slate-200 bg-surface text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <div>
                        <div className="font-semibold">{perm.label}</div>
                        <div className="font-mono text-xs opacity-70">{perm.code}</div>
                      </div>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded ${
                          granted
                            ? "bg-emerald-600 text-white"
                            : "border border-slate-300 bg-white"
                        }`}
                      >
                        {granted && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
