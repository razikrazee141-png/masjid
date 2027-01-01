"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { findLoginAction, dismissPasswordRequestAction } from "@/app/actions/platform";
import { IssueLoginButton } from "@/components/auth/issue-login";
import { saved } from "@/components/layout/save-error";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { PlatformPerson } from "@/lib/data/platform";
import { formatDay } from "@/lib/format";

function DismissButton({ person }: { person: PlatformPerson }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        if (saved(await dismissPasswordRequestAction(person.user_id))) router.refresh();
        setLoading(false);
      }}
    >
      Ignore
    </Button>
  );
}

/** A person with a login, and the button that gives them a new password. */
export function PersonRow({ person, request = false }: { person: PlatformPerson; request?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">{person.full_name ?? "No name yet"}</p>
        <p>{person.phone}</p>
        <p>{person.roles ?? "Not part of a masjid yet"}</p>
        <p>
          {request && person.requested_at
            ? `Asked on ${formatDay(person.requested_at)}`
            : person.first_password
              ? "Has not replaced the first password yet"
              : person.last_sign_in_at
                ? `Last signed in on ${formatDay(person.last_sign_in_at)}`
                : "Has not signed in yet"}
        </p>
      </div>
      {person.platform_admin ? (
        <p className="text-sm text-slate-600">This is a developer login. Change it on its own profile page.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {request && <DismissButton person={person} />}
          <IssueLoginButton name={person.full_name ?? person.phone} phone={person.phone} hasLogin platform />
        </div>
      )}
    </div>
  );
}

/** Looks a number up first, so a password is never replaced by accident. */
export function FindLogin() {
  const [phone, setPhone] = React.useState("");
  const [found, setFound] = React.useState<{ phone: string; person: PlatformPerson | null } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFound(null);
    setLoading(true);
    const result = await findLoginAction(phone);
    setLoading(false);
    if (result.ok) setFound(result);
    else setError(result.error);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1 space-y-1.5">
          <Label htmlFor="find-phone">Mobile number</Label>
          <Input
            id="find-phone"
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? "Looking…" : "Find"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {found && (
        <div key={found.phone} className="rounded-xl bg-slate-50 p-4">
          {found.person ? (
            <PersonRow person={found.person} />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-700">{found.phone} has no login yet.</p>
              <IssueLoginButton name={found.phone} phone={found.phone} hasLogin={false} platform />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
