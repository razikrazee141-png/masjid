import Link from "next/link";
import { redirect } from "next/navigation";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { HeaderSignOutButton } from "@/components/mobile/sign-out-button";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { Badge } from "@/components/ui/badge";
import { getShellContext } from "@/lib/auth/shell-context";

export default async function OnboardingPage() {
  const ctx = await getShellContext();
  if (!ctx.signedIn && ctx.configured) redirect("/login?next=/onboarding");
  // Registration is only for people who have no masjid open or waiting.
  if (ctx.masjidId && ctx.signedIn && (ctx.configured || ctx.roleCode !== "masjid_super_admin")) {
    redirect("/dashboard");
  }
  if (ctx.closed?.reason === "awaiting_approval") redirect("/mobile/not-linked");

  const phone = ctx.userPhone ?? "";
  return (
    <div className="teal-wash min-h-screen">
      <header className="bg-brand-900">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <MasjidLogo tone="light" />
            </Link>
            {!ctx.configured && (
              <Badge variant="gold" className="hidden sm:inline-flex">
                Local preview
              </Badge>
            )}
          </div>
          <HeaderSignOutButton configured={ctx.configured} />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-2xl text-brand-900">Register your masjid</h1>
          <p className="mt-1 text-slate-700">
            Send your details. Your masjid is registered once the app administrator approves them.
          </p>
        </div>
        <OnboardingWizard
          initialPhone={phone}
          // Without a saved name the context falls back to the number or a placeholder.
          initialFullName={/^\+?\d|^Administrator$|^Preview Admin$/.test(ctx.userName) ? "" : ctx.userName}
        />
      </main>
    </div>
  );
}
