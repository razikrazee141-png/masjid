"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { demoSignOutAction } from "@/app/actions/onboarding";
import { createClient } from "@/lib/supabase/client";

export function MobileSignOutButton({ configured }: { configured: boolean }) {
  const router = useRouter();

  async function handleSignOut() {
    if (configured) await createClient().auth.signOut();
    else await demoSignOutAction();
    router.push("/login?next=/mobile");
    router.refresh();
  }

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
