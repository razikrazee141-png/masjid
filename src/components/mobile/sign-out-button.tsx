"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { demoSignOutAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

function useSignOut(configured: boolean, loginPath: string) {
  const router = useRouter();
  return async () => {
    if (configured) await createClient().auth.signOut();
    else await demoSignOutAction();
    router.push(loginPath);
    router.refresh();
  };
}

/** For the dark bar at the top of the platform page. */
export function HeaderSignOutButton({ configured }: { configured: boolean }) {
  const handleSignOut = useSignOut(configured, "/login");
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSignOut}
      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
    >
      <LogOut className="h-4 w-4" />
      Sign out
    </Button>
  );
}

export function MobileSignOutButton({ configured }: { configured: boolean }) {
  const handleSignOut = useSignOut(configured, "/login?next=/mobile");

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white font-semibold text-teal-800 shadow-[0_2px_10px_rgb(15_90_85/0.08)] hover:bg-teal-50"
    >
      <LogOut className="h-4 w-4" />
      Sign out
    </button>
  );
}
