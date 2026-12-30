"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Home,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  createMasjidAction,
  inviteCommitteeMemberAction,
  upsertAdminProfileAction,
} from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { LanguageCode } from "@/types/database";

interface OnboardingWizardProps {
  initialPhone: string;
  initialFullName?: string;
  existingMasjid?: { id: string; name: string; masjid_code: string } | null;
}

const STEPS = [
  { id: 1, label: "Masjid Profile", icon: Building2 },
  { id: 2, label: "Super Admin Profile", icon: UserCheck },
  { id: 3, label: "Committee Invites", icon: Users },
  { id: 4, label: "Household Setup", icon: Home },
  { id: 5, label: "Complete", icon: CheckCircle2 },
] as const;

export function OnboardingWizard({
  initialPhone,
  initialFullName = "",
  existingMasjid = null,
}: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<number>(existingMasjid ? 2 : 1);
  const [masjid, setMasjid] = React.useState(existingMasjid);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [invitedList, setInvitedList] = React.useState<
    Array<{ name: string; phone: string; role: string }>
  >([]);

  // Step 1: Masjid registration
  const [masjidForm, setMasjidForm] = React.useState({
    name: "",
    address: "",
    village_town: "",
    district: "",
    state: "Karnataka",
    pin_code: "",
    contact_number: initialPhone,
    email: "",
    registration_number: "",
    registration_details: "",
    default_language: "en" as LanguageCode,
  });

  // Step 2: Admin profile
  const [profileForm, setProfileForm] = React.useState({
    full_name: initialFullName,
    phone: initialPhone,
    designation: "President / Mutawalli",
    address: "",
    preferred_language: "en" as LanguageCode,
  });

  // Step 3: Committee invitation
  const [inviteForm, setInviteForm] = React.useState({
    full_name: "",
    phone: "",
    role_code: "secretary" as
      | "president"
      | "secretary"
      | "treasurer"
      | "imam"
      | "education_coordinator"
      | "welfare_coordinator"
      | "committee_member",
    designation: "Secretary",
    address: "",
    responsibilities: "",
  });

  async function handleCreateMasjid(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await createMasjidAction(masjidForm);
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? "Could not create Masjid.");
      return;
    }

    setMasjid({
      id: res.data.id,
      name: masjidForm.name,
      masjid_code: res.data.masjid_code,
    });
    setStep(2);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await upsertAdminProfileAction(profileForm);
    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? "Could not save profile.");
      return;
    }
    setStep(3);
  }

  async function handleInviteCommittee(e: React.FormEvent) {
    e.preventDefault();
    if (!masjid) return;
    setError(null);
    setLoading(true);
    const res = await inviteCommitteeMemberAction(masjid.id, inviteForm);
    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? "Could not send invitation.");
      return;
    }

    setInvitedList((prev) => [
      ...prev,
      {
        name: inviteForm.full_name,
        phone: inviteForm.phone,
        role: inviteForm.designation,
      },
    ]);
    setInviteForm({
      full_name: "",
      phone: "",
      role_code: "committee_member",
      designation: "Committee Member",
      address: "",
      responsibilities: "",
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Progress bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <div
              key={s.id}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                isCurrent
                  ? "border-gold-500 bg-brand-900 text-white"
                  : isDone
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{s.label}</span>
            </div>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {step === 1 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Step 2: Create Masjid Profile</CardTitle>
                <CardDescription>
                  Your masjid gets its own workspace, code and settings.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateMasjid} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="masjid-name">Masjid Name *</Label>
                <Input
                  id="masjid-name"
                  placeholder="e.g., Jumma Masjid Thirthahalli"
                  value={masjidForm.name}
                  onChange={(e) => setMasjidForm({ ...masjidForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="masjid-address">Full Address *</Label>
                <Input
                  id="masjid-address"
                  placeholder="Street, Landmark, Area"
                  value={masjidForm.address}
                  onChange={(e) => setMasjidForm({ ...masjidForm, address: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-town">Village / Town *</Label>
                <Input
                  id="masjid-town"
                  placeholder="Thirthahalli"
                  value={masjidForm.village_town}
                  onChange={(e) =>
                    setMasjidForm({ ...masjidForm, village_town: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-district">District *</Label>
                <Input
                  id="masjid-district"
                  placeholder="Shivamogga"
                  value={masjidForm.district}
                  onChange={(e) =>
                    setMasjidForm({ ...masjidForm, district: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-state">State *</Label>
                <Input
                  id="masjid-state"
                  value={masjidForm.state}
                  onChange={(e) => setMasjidForm({ ...masjidForm, state: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-pin">PIN Code *</Label>
                <Input
                  id="masjid-pin"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="577432"
                  value={masjidForm.pin_code}
                  onChange={(e) =>
                    setMasjidForm({
                      ...masjidForm,
                      pin_code: e.target.value.replace(/\D/g, "").slice(0, 6),
                    })
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-phone">Contact Number *</Label>
                <Input
                  id="masjid-phone"
                  type="tel"
                  value={masjidForm.contact_number}
                  onChange={(e) =>
                    setMasjidForm({ ...masjidForm, contact_number: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-email">Email (Optional)</Label>
                <Input
                  id="masjid-email"
                  type="email"
                  placeholder="office@masjid.org"
                  value={masjidForm.email}
                  onChange={(e) => setMasjidForm({ ...masjidForm, email: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-reg">Waqf / Registration No. (Optional)</Label>
                <Input
                  id="masjid-reg"
                  value={masjidForm.registration_number}
                  onChange={(e) =>
                    setMasjidForm({ ...masjidForm, registration_number: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="masjid-lang">Default Language</Label>
                <select
                  id="masjid-lang"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                  value={masjidForm.default_language}
                  onChange={(e) =>
                    setMasjidForm({
                      ...masjidForm,
                      default_language: e.target.value as LanguageCode,
                    })
                  }
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  <option value="ml">മലയാളം (Malayalam)</option>
                  <option value="ar">العربية (Arabic)</option>
                </select>
              </div>

              <div className="flex justify-end sm:col-span-2 pt-2">
                <Button type="submit" variant="default" size="lg" disabled={loading}>
                  {loading ? "Creating Masjid..." : "Create Masjid & Continue"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 3: Super Admin Profile</CardTitle>
            <CardDescription>
              You are the Masjid Super Admin for{" "}
              <strong className="text-brand-900">{masjid?.name ?? "your Masjid"}</strong>.
              {masjid?.masjid_code && (
                <span className="ml-2 font-mono text-xs text-gold-600">
                  ({masjid.masjid_code})
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="admin-name">Full Name *</Label>
                <Input
                  id="admin-name"
                  value={profileForm.full_name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, full_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-phone">Mobile Number *</Label>
                <Input
                  id="admin-phone"
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-designation">Designation *</Label>
                <Input
                  id="admin-designation"
                  value={profileForm.designation}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, designation: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="admin-address">Address</Label>
                <Input
                  id="admin-address"
                  value={profileForm.address}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, address: e.target.value })
                  }
                />
              </div>
              <div className="flex justify-end sm:col-span-2 pt-2">
                <Button type="submit" variant="default" size="lg" disabled={loading}>
                  {loading ? "Saving..." : "Save Profile & Continue"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 4: Committee Registration</CardTitle>
            <CardDescription>
              Invite committee members by mobile number. Each invited person verifies their own OTP before accessing the platform.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleInviteCommittee} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-name">Member Name *</Label>
                <Input
                  id="inv-name"
                  value={inviteForm.full_name}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, full_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-phone">Mobile Number *</Label>
                <Input
                  id="inv-phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={inviteForm.phone}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, phone: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-role">Role</Label>
                <select
                  id="inv-role"
                  className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={inviteForm.role_code}
                  onChange={(e) =>
                    setInviteForm({
                      ...inviteForm,
                      role_code: e.target.value as typeof inviteForm.role_code,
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
              <div className="space-y-1.5">
                <Label htmlFor="inv-desig">Designation *</Label>
                <Input
                  id="inv-desig"
                  value={inviteForm.designation}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, designation: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="inv-resp">Assigned Responsibilities</Label>
                <Input
                  id="inv-resp"
                  placeholder="e.g., Monthly accounts and donation receipts"
                  value={inviteForm.responsibilities}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, responsibilities: e.target.value })
                  }
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <Button type="submit" variant="outline" disabled={loading}>
                  <Plus className="h-4 w-4" />
                  {loading ? "Inviting..." : "Add Committee Invitation"}
                </Button>
                <Button type="button" variant="default" onClick={() => setStep(4)}>
                  Continue to Household Setup
                </Button>
              </div>
            </form>

            {invitedList.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Queued Invitations ({invitedList.length})
                </p>
                {invitedList.map((inv, idx) => (
                  <div
                    key={`${inv.phone}-${idx}`}
                    className="flex items-center justify-between rounded-md bg-white px-3 py-2 text-sm border border-slate-200"
                  >
                    <span className="font-medium text-brand-900">{inv.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="gold">{inv.role}</Badge>
                      <span className="text-xs text-slate-500">{inv.phone}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 5: Jamaat Household Registration</CardTitle>
            <CardDescription>
              Add your families once setup is complete.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-brand-700/15 bg-surface p-4 text-sm text-slate-700 space-y-1.5">
              <p className="font-semibold text-brand-900">Two ways to add households</p>
              <p>
                Register families one at a time, or upload a CSV list. Both are under Households in the dashboard.
              </p>
            </div>
            <div className="flex justify-end">
              <Button variant="default" size="lg" onClick={() => setStep(5)}>
                Complete Setup
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 5 && (
        <Card className="border-emerald-200 bg-white">
          <CardHeader className="text-center items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mb-2">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">Masjid Setup Complete</CardTitle>
            <CardDescription className="max-w-md">
              <strong className="text-brand-900">{masjid?.name}</strong> is registered with default settings and a 30-day free trial.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            <Button
              size="lg"
              variant="default"
              onClick={() => {
                router.push("/dashboard");
                router.refresh();
              }}
            >
              Open Masjid Dashboard
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
