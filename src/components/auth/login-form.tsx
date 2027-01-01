"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Phone } from "lucide-react";
import { ForgotPassword } from "@/components/auth/forgot-password";
import { createClient } from "@/lib/supabase/client";
import { completeSignInAction, demoSignInAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { phoneSchema } from "@/lib/validation/phase1";
import { normalizePhoneE164 } from "@/lib/utils";

interface LoginFormProps {
  configured: boolean;
  nextPath?: string;
  /** Preview only: office holders whose sign-in can be tried. */
  sampleAccounts?: Array<{ label: string; phone: string }>;
}

export function LoginForm({
  configured,
  nextPath = "/dashboard",
  sampleAccounts = [],
}: LoginFormProps) {
  const router = useRouter();
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = phoneSchema.safeParse(phone);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid mobile number.");
      return;
    }
    if (!configured) {
      await signInToPreview(parsed.data);
      return;
    }

    setLoading(true);
    try {
      const { error: signInError } = await createClient().auth.signInWithPassword({
        phone: normalizePhoneE164(parsed.data),
        password,
      });
      if (signInError) {
        setPassword("");
        setError(
          signInError.status === 429
            ? "Too many tries. Wait a few minutes, then try again."
            : signInError.status === 400
            ? "Wrong mobile number or password."
            : "Could not sign in. Please try again."
        );
        return;
      }

      const linked = await completeSignInAction();
      if (!linked.ok) {
        setError(linked.error ?? "Signed in, but your masjid could not be loaded. Try again.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {!configured && (
        <div className="rounded-lg bg-gold-100 p-3 text-sm leading-relaxed text-brand-900">
          <strong>Local preview.</strong> No password needed: choose an account or enter any mobile number.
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

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="mobile-number">Mobile number</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <Input
              id="mobile-number"
              type="tel"
              inputMode="tel"
              autoComplete="username"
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

        {configured && (
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="pl-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </Button>
        {configured && (
          <p className="text-center text-sm text-slate-600">
            First time here? Ask your masjid office for a login. To register a new masjid, ask the
            app administrator.
          </p>
        )}
      </form>
      {configured && <ForgotPassword phone={phone} />}
    </div>
  );
}
