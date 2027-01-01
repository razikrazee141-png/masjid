"use client";

import * as React from "react";
import { requestPasswordAction } from "@/app/actions/platform";
import { Button } from "@/components/ui/button";

/** Asks for a new password for the number already typed into the sign-in form. */
export function ForgotPassword({ phone }: { phone: string }) {
  const [open, setOpen] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function send() {
    setError(null);
    setLoading(true);
    try {
      const result = await requestPasswordAction(phone);
      if (result.ok) setSent(true);
      else setError(result.error ?? "Could not send. Please try again.");
    } catch {
      setError("Could not send. Check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <div className="text-center">
        <Button type="button" variant="ghost" size="sm" className="text-sm" onClick={() => setOpen(true)}>
          Forgot password?
        </Button>
      </div>
    );
  }
  return (
    <div role="status" className="space-y-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-700">
      {sent ? (
        <p>
          Request sent. If this number has a login, the app administrator will send a new password to it. For a
          quicker answer, ask your masjid office.
        </p>
      ) : (
        <>
          <p>
            Your masjid office can give you a new password straight away. If you are the main admin, type your
            mobile number above and send a request.
          </p>
          <Button type="button" variant="outline" size="sm" disabled={loading} onClick={send}>
            {loading ? "Sending…" : "Send request"}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
