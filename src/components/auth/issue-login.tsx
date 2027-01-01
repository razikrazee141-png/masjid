"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, MessageCircle } from "lucide-react";
import { issueLoginAction, issuePlatformLoginAction } from "@/app/actions/logins";
import { Button } from "@/components/ui/button";

interface Issued {
  phone: string;
  password: string;
}

/** The password is shown once and stored nowhere in readable form. */
function IssuedLogin({ issued, onDone }: { issued: Issued; onDone: () => void }) {
  const [copied, setCopied] = React.useState(false);
  const text = `Assalamu Alaikum. Your masjid app login:\n${window.location.origin}/login\nMobile number: ${issued.phone}\nFirst password: ${issued.password}\nYou will choose your own password when you sign in.`;

  return (
    <div role="status" className="w-full space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-slate-900">
      <p>
        First password for {issued.phone}:
        <strong className="mt-1 block select-all font-mono text-lg">{issued.password}</strong>
      </p>
      <p>Give it to them now. It is not shown again, and they choose their own when they sign in.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
          }}
        >
          <Copy className="h-4 w-4" />
          {copied ? "Copied" : "Copy"}
        </Button>
        <a
          href={`https://wa.me/${issued.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
        >
          <Button size="sm" variant="outline" tabIndex={-1}>
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </Button>
        </a>
        <Button size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

export function IssueLoginButton({
  name,
  phone,
  hasLogin,
  platform = false,
}: {
  name: string;
  phone: string;
  hasLogin: boolean;
  /** Issued by the platform admin, for any masjid. */
  platform?: boolean;
}) {
  const router = useRouter();
  const [issued, setIssued] = React.useState<Issued | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleClick() {
    if (
      hasLogin &&
      !window.confirm(`Give ${name} a new password? Their old one stops working and they are signed out.`)
    ) {
      return;
    }
    setError(null);
    setLoading(true);
    const res = await (platform ? issuePlatformLoginAction : issueLoginAction)(phone);
    setLoading(false);
    if (res.ok) setIssued(res);
    else setError(res.error);
  }

  if (issued) {
    return (
      <IssuedLogin
        issued={issued}
        onDone={() => {
          setIssued(null);
          router.refresh();
        }}
      />
    );
  }
  return (
    <div className="space-y-1.5">
      <Button size="sm" variant="outline" disabled={loading} onClick={handleClick}>
        <KeyRound className="h-4 w-4" />
        {loading ? "Saving…" : hasLogin ? "New password" : "Create login"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
