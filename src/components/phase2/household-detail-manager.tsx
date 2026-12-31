"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { IdCard, Plus, Trash2, UserPlus } from "lucide-react";
import {
  createHouseholdMemberAction,
  deleteHouseholdMemberAction,
  issueDigitalIdAction,
} from "@/app/actions/phase2";
import { IssueLoginButton } from "@/components/auth/issue-login";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { normalizePhoneE164 } from "@/lib/utils";
import type { DemoDigitalId, DemoHouseholdMember, EmploymentStatus } from "@/lib/demo/store";

interface HouseholdDetailManagerProps {
  householdId: string;
  members: DemoHouseholdMember[];
  digitalIds: DemoDigitalId[];
  /** Numbers that can sign in, or null when this person may not hand out logins. */
  loginPhones: string[] | null;
  /** The family's main number, which has its own button, and the viewer's own. */
  hideLoginFor: Array<string | null>;
}

export function HouseholdDetailManager({
  householdId,
  members,
  digitalIds,
  loginPhones,
  hideLoginFor,
}: HouseholdDetailManagerProps) {
  const router = useRouter();
  const [showAdd, setShowAdd] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    full_name: "",
    relationship: "Son",
    gender: "male" as "male" | "female" | "other",
    date_of_birth: "",
    phone: "",
    education_level: "",
    school_or_college: "",
    is_student: false,
    occupation: "",
    employment_status: "student" as EmploymentStatus,
    is_head: false,
  });

  const cardByMember = new Map(digitalIds.map((d) => [d.member_id, d]));

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    const res = await createHouseholdMemberAction({
      household_id: householdId,
      ...form,
    });
    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? "Could not add family member.");
      return;
    }

    setNotice(`${form.full_name} added to this household.`);
    setForm({
      full_name: "",
      relationship: "Son",
      gender: "male",
      date_of_birth: "",
      phone: "",
      education_level: "",
      school_or_college: "",
      is_student: false,
      occupation: "",
      employment_status: "student",
      is_head: false,
    });
    setShowAdd(false);
    router.refresh();
  }

  async function handleIssueId(memberId: string) {
    setError(null);
    setLoading(true);
    const res = await issueDigitalIdAction(memberId);
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Could not issue Digital ID.");
      return;
    }
    setNotice(`Digital Jamaat ID ${res.data.card_number} issued.`);
    router.refresh();
  }

  async function handleRemove(memberId: string) {
    setLoading(true);
    saved(await deleteHouseholdMemberAction(householdId, memberId));
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brand-900">
          Family Members ({members.length})
        </h2>
        <Button variant="default" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <UserPlus className="h-4 w-4" />
          Add Family Member
        </Button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {showAdd && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add Family Member</CardTitle>
            <CardDescription>
              Members can be recorded without requiring a mobile app login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddMember} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="m-name">Full Name *</Label>
                <Input
                  id="m-name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-rel">Relationship *</Label>
                <select
                  id="m-rel"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.relationship}
                  onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                >
                  <option value="Spouse">Spouse</option>
                  <option value="Son">Son</option>
                  <option value="Daughter">Daughter</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-gender">Gender</Label>
                <select
                  id="m-gender"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.gender}
                  onChange={(e) =>
                    setForm({ ...form, gender: e.target.value as "male" | "female" | "other" })
                  }
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-edu">Education Level</Label>
                <Input
                  id="m-edu"
                  placeholder="e.g., B.Tech, SSLC, 8th Std"
                  value={form.education_level}
                  onChange={(e) => setForm({ ...form, education_level: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-school">School / College</Label>
                <Input
                  id="m-school"
                  value={form.school_or_college}
                  onChange={(e) => setForm({ ...form, school_or_college: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-emp">Employment Status</Label>
                <select
                  id="m-emp"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.employment_status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      employment_status: e.target.value as EmploymentStatus,
                      is_student: e.target.value === "student",
                    })
                  }
                >
                  <option value="student">Student</option>
                  <option value="employed">Employed</option>
                  <option value="self_employed">Self-Employed</option>
                  <option value="unemployed">Unemployed / Job Seeker</option>
                  <option value="homemaker">Homemaker</option>
                  <option value="retired">Retired</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-occ">Occupation</Label>
                <Input
                  id="m-occ"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-phone">Mobile (Optional)</Label>
                <Input
                  id="m-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  <Plus className="h-4 w-4" />
                  Save Member
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {members.map((m) => {
          const card = cardByMember.get(m.id);
          const phone = m.phone ? normalizePhoneE164(m.phone) : null;
          return (
            <Card key={m.id}>
              <CardContent className="p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-brand-900">{m.full_name}</span>
                      {m.is_head && <Badge variant="gold">Head</Badge>}
                    </div>
                    <p className="text-xs text-slate-500">
                      {m.relationship} · <span className="font-mono">{m.member_code}</span>
                    </p>
                  </div>
                  <Badge variant={m.is_student ? "brand" : "neutral"} className="capitalize">
                    {m.employment_status.replace("_", " ")}
                  </Badge>
                </div>

                <div className="text-xs text-slate-600 grid grid-cols-2 gap-1.5">
                  <div>Education: {m.education_level ?? "—"}</div>
                  <div>Occupation: {m.occupation ?? "—"}</div>
                  {m.school_or_college && (
                    <div className="col-span-2 truncate">
                      Institution: {m.school_or_college}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {card ? (
                    <Badge variant="success">
                      <IdCard className="mr-1 h-3 w-3" />
                      {card.card_number}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loading}
                      onClick={() => handleIssueId(m.id)}
                    >
                      <IdCard className="h-3.5 w-3.5" />
                      Issue Digital ID
                    </Button>
                  )}

                  {!m.is_head && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => handleRemove(m.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                {loginPhones && phone && !hideLoginFor.includes(phone) && (
                  <IssueLoginButton
                    name={m.full_name}
                    phone={phone}
                    hasLogin={loginPhones.includes(phone)}
                  />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
