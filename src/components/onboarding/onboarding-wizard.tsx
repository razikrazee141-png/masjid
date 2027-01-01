"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createMasjidAction, upsertAdminProfileAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { LanguageCode } from "@/types/database";

interface OnboardingWizardProps {
  initialPhone: string;
  initialFullName?: string;
}

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  id: string;
  label: string;
  wide?: boolean;
  onChange: (value: string) => void;
}

function Field({ id, label, wide, onChange, ...input }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", wide && "sm:col-span-2")}>
      <Label htmlFor={id}>{input.required ? label : `${label} (optional)`}</Label>
      <Input id={id} onChange={(e) => onChange(e.target.value)} {...input} />
    </div>
  );
}

/** Two steps, then the request waits for the app administrator. */
export function OnboardingWizard({ initialPhone, initialFullName = "" }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [person, setPerson] = React.useState({
    full_name: initialFullName,
    phone: initialPhone,
    designation: "President / Mutawalli",
    address: "",
    preferred_language: "en" as LanguageCode,
  });
  const [masjid, setMasjid] = React.useState({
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
  const personField = (key: keyof typeof person) => ({
    value: person[key],
    onChange: (value: string) => setPerson((p) => ({ ...p, [key]: value })),
  });
  const masjidField = (key: keyof typeof masjid) => ({
    value: masjid[key],
    onChange: (value: string) => setMasjid((m) => ({ ...m, [key]: value })),
  });

  async function send(action: () => Promise<{ ok: boolean; error?: string }>, next: () => void) {
    setError(null);
    setLoading(true);
    try {
      const result = await action();
      if (result.ok) next();
      else setError(result.error ?? "Could not save. Please try again.");
    } catch {
      setError("Could not save. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <p className="text-sm text-slate-600">Step {step} of 2</p>
        <CardTitle>{step === 1 ? "About you" : "About the masjid"}</CardTitle>
        <CardDescription>
          {step === 1
            ? "You will be the main admin of this masjid."
            : "The app administrator checks these details before the masjid is registered."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {step === 1 ? (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(() => upsertAdminProfileAction(person), () => setStep(2));
            }}
          >
            <Field id="admin-name" label="Full name" wide required autoComplete="name" {...personField("full_name")} />
            <Field id="admin-phone" label="Mobile number" type="tel" required {...personField("phone")} />
            <Field id="admin-designation" label="Designation" required {...personField("designation")} />
            <Field id="admin-address" label="Address" wide {...personField("address")} />
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" size="lg" disabled={loading}>
                {loading ? "Saving…" : "Continue"}
              </Button>
            </div>
          </form>
        ) : (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(
                () => createMasjidAction(masjid),
                () => {
                  router.push("/mobile/not-linked");
                  router.refresh();
                }
              );
            }}
          >
            <Field
              id="masjid-name"
              label="Masjid name"
              wide
              required
              placeholder="e.g. Jumma Masjid Thirthahalli"
              {...masjidField("name")}
            />
            <Field
              id="masjid-address"
              label="Full address"
              wide
              required
              placeholder="Street, landmark, area"
              {...masjidField("address")}
            />
            <Field id="masjid-town" label="Village or town" required {...masjidField("village_town")} />
            <Field id="masjid-district" label="District" required {...masjidField("district")} />
            <Field id="masjid-state" label="State" required {...masjidField("state")} />
            <Field
              id="masjid-pin"
              label="PIN code"
              required
              inputMode="numeric"
              maxLength={6}
              value={masjid.pin_code}
              onChange={(value) => setMasjid((m) => ({ ...m, pin_code: value.replace(/\D/g, "").slice(0, 6) }))}
            />
            <Field id="masjid-phone" label="Contact number" type="tel" required {...masjidField("contact_number")} />
            <Field id="masjid-email" label="Email" type="email" {...masjidField("email")} />
            <Field id="masjid-reg" label="Waqf or registration number" {...masjidField("registration_number")} />
            <div className="space-y-1.5">
              <Label htmlFor="masjid-lang">Language</Label>
              <select
                id="masjid-lang"
                className="flex h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                value={masjid.default_language}
                onChange={(e) => masjidField("default_language").onChange(e.target.value)}
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="ml">മലയാളം (Malayalam)</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>
            <div className="flex justify-between gap-3 sm:col-span-2">
              <Button type="button" size="lg" variant="ghost" disabled={loading} onClick={() => setStep(1)}>
                Back
              </Button>
              <Button type="submit" size="lg" disabled={loading}>
                {loading ? "Sending…" : "Send for approval"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
