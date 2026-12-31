"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  // Matches the entry in the server log, so a report can be traced.
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <main className="teal-wash flex min-h-screen items-center justify-center px-4">
      <div role="alert" className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">This page could not be loaded</h1>
        <p className="text-slate-700">Check your internet connection, then try again.</p>
        <Button size="lg" className="w-full" onClick={() => retry()}>
          Try again
        </Button>
        {/* A full page load also clears whatever went wrong. */}
        <a href="/" className="block py-2 font-semibold text-teal-800 hover:underline">
          Go to the start page
        </a>
        {digest && <p className="text-xs text-slate-600">Error code: {digest}</p>}
      </div>
    </main>
  );
}
