"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, Phone, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { completeSignInAction, demoSignInAction } from "@/app/actions/onboarding";
import { localTestSignInAction } from "@/app/actions/local-test";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { otpSchema, phoneSchema } from "@/lib/validation/phase1";
import { normalizePhoneE164 } from "@/lib/utils";

interface OtpLoginFormProps {
  configured: boolean;
  nextPath?: string;
  /** Preview only: office holders whose sign-in can be tried. */
  sampleAccounts?: Array<{ label: string; phone: string }>;
  /** Development only: a test number that signs in without a code. */
  localTestPhone?: string;
}

/** Supabase sends at most one code a minute to the same number. */
const RESEND_SECONDS = 60;

export function OtpLoginForm({
  configured,
  nextPath = "/dashboard",
  sampleAccounts = [],
  localTestPhone,
}: OtpLoginFormProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<"phone" | "otp">("phone");
  const [phone, setPhone] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [resendIn, setResendIn] = React.useState(0);

  React.useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const normalizedPhone = normalizePhoneE164(phone || "");

  async function signInToPreview(number: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await demoSignInAction(number);
      if (!res.ok) {
        setError(res.error ?? "Could not sign in.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function signInAsLocalTest() {
    setError(null);
    setLoading(true);
    try {
      let res = await localTestSignInAction();
      if (res.ok) res = await completeSignInAction();
      if (!res.ok) {
        setError(res.error ?? "Could not sign in.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = phoneSchema.safeParse(phone);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid mobile number.");
      return;
    }

    if (!configured) {
      await signInToPreview(parsed.data);
      return;
    }

    await sendCode(normalizePhoneE164(parsed.data));
  }

  async function sendCode(number: string) {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({ phone: number });

      if (otpError) {
        setError(otpError.message);
        return;
      }

      setNotice(`A 6-digit verification code was sent to ${number}.`);
      setOtp("");
      setResendIn(RESEND_SECONDS);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = otpSchema.safeParse(otp);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter the 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        phone: normalizedPhone,
        token: parsed.data,
        type: "sms",
      });

      if (verifyError) {
        setError(verifyError.message);
        return;
      }

      const linked = await completeSignInAction();
      if (!linked.ok) {
        setError(linked.error ?? "Signed in, but your masjid could not be loaded. Try again.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {!configured && (
        <div className="rounded-lg bg-gold-100 p-3 text-sm leading-relaxed text-brand-900">
          <strong>Local preview.</strong> No code needed: choose an account or enter any mobile number.
          {sampleAccounts.length > 0 && (
            <div className="mt-3">
              <div className="flex flex-wrap gap-2">
                {sampleAccounts.map((a) => (
                  <button
                    key={a.phone}
                    type="button"
                    disabled={loading}
                    onClick={() => signInToPreview(a.phone)}
                    className="cursor-pointer rounded border border-gold-500/50 bg-white px-2.5 py-1.5 text-sm hover:border-gold-600"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {localTestPhone && (
        <div className="rounded-lg bg-gold-100 p-3 text-sm leading-relaxed text-brand-900">
          <strong>This computer only.</strong> Your test number needs no code.
          <Button size="lg" className="mt-3 w-full" disabled={loading} onClick={signInAsLocalTest}>
            {loading ? "Signing in…" : `Sign in as ${localTestPhone}`}
          </Button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {step === "phone" ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mobile-number">Mobile number</Label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                id="mobile-number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                className="pl-10"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <p className="text-xs text-slate-500">
              Outside India, start with your country code.
            </p>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {configured
              ? loading ? "Sending code…" : "Send code"
              : loading ? "Signing in…" : "Sign in"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="otp-code">6-digit code</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                className="pl-10 text-center text-lg font-semibold tracking-[0.4em]"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
            </div>
          </div>

          <Button type="submit" size="lg" variant="default" className="w-full" disabled={loading}>
            {loading ? "Checking…" : "Sign in"}
            <ShieldCheck className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={loading || resendIn > 0}
            onClick={() => sendCode(normalizedPhone)}
          >
            {resendIn > 0 ? `Send again in ${resendIn}s` : "Send again"}
          </Button>

          <button
            type="button"
            onClick={() => {
              setStep("phone");
              setOtp("");
              setNotice(null);
              setError(null);
            }}
            className="w-full text-center text-xs font-medium text-slate-600 hover:text-brand-900"
          >
            Change mobile number
          </button>
        </form>
      )}
    </div>
  );
}
