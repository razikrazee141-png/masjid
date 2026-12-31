"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { passwordSchema } from "@/lib/validation/phase1";

export function PasswordForm() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Use at least 8 characters.");
      return;
    }
    if (password !== again) {
      setError("The two passwords are not the same.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) {
        setError(
          updateError.code === "same_password"
            ? "Choose a password you have not used here before."
            : updateError.code === "weak_password"
            ? "That password is too easy to guess. Choose a longer one."
            : updateError.code === "reauthentication_needed"
            ? "Sign out, sign in again, then change your password."
            : "Could not save your password. Please try again."
        );
        return;
      }
      router.push("/dashboard"); // sends families on to their own page
      router.refresh();
    } catch {
      setError("Could not save your password. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <p className="text-xs text-slate-600">At least 8 characters.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-password-again">New password again</Label>
        <Input
          id="new-password-again"
          type="password"
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          required
        />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
