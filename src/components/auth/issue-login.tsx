"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, MessageCircle } from "lucide-react";
import { issueLoginAction, issuePlatformLoginAction } from "@/app/actions/logins";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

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
}: {
  name: string;
  phone: string;
  hasLogin: boolean;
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
    const res = await issueLoginAction(phone);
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

export function PlatformLoginForm() {
  const [phone, setPhone] = React.useState("");
  const [issued, setIssued] = React.useState<Issued | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !window.confirm(
        `Create a login for ${phone}? If this number already has one, its old password stops working.`
      )
    ) {
      return;
    }
    setError(null);
    setLoading(true);
    const res = await issuePlatformLoginAction(phone);
    setLoading(false);
    if (res.ok) {
      setIssued(res);
      setPhone("");
    } else setError(res.error);
  }

  if (issued) return <IssuedLogin issued={issued} onDone={() => setIssued(null)} />;
  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1 space-y-1">
        <Label htmlFor="platform-phone">Mobile number</Label>
        <Input
          id="platform-phone"
          type="tel"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? "Saving…" : "Create login"}
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
