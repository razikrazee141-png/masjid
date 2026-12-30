"use client";

import * as React from "react";
import { X } from "lucide-react";

const EVENT = "masjid:save-error";

/** True when a save worked. Otherwise shows the reason at the top of the page. */
export function saved(result: { ok: boolean; error?: string }): boolean {
  if (!result.ok) {
    window.dispatchEvent(
      new CustomEvent(EVENT, { detail: result.error ?? "Could not save. Please try again." })
    );
  }
  return result.ok;
}

export function SaveErrorBar() {
  const [message, setMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    const show = (e: Event) => setMessage((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);

  if (!message) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 top-20 z-50 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={() => setMessage(null)}
        aria-label="Dismiss"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-red-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
