import Link from "next/link";
import { redirect } from "next/navigation";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTenantContext } from "@/lib/auth/session";
import { getShellContext } from "@/lib/auth/shell-context";
import { getDemoSession, getDemoState } from "@/lib/demo/store";
import { isSupabaseConfigured } from "@/lib/utils";

export default async function OnboardingPage() {
  const configured = isSupabaseConfigured();

  // Office holders already belong to a masjid; registration is not for them.
  const { roleCode } = await getShellContext();
  if (roleCode && roleCode !== "masjid_super_admin") redirect("/dashboard");

  let initialPhone = "";
  let initialFullName = "";
  let primaryMasjid: { id: string; name: string; masjid_code: string } | null = null;

  if (!configured) {
    const demoSession = await getDemoSession();
    const demoState = getDemoState();
    initialPhone = demoSession?.phone ?? "+91 98765 43210";
    initialFullName = demoSession
      ? (demoState.profiles[demoSession.userId]?.full_name ?? "")
      : "";
    const userMasjid = demoSession
      ? demoState.masjids.find((m) => m.created_by === demoSession.userId) ?? null
      : null;
    if (userMasjid) {
      primaryMasjid = {
        id: userMasjid.id,
        name: userMasjid.name,
        masjid_code: userMasjid.masjid_code,
      };
    }
  } else {
    const context = await getTenantContext();
    if (!context) {
      redirect("/login?next=/onboarding");
    }
    initialPhone = context.phone ?? "";
    initialFullName = context.profile?.full_name ?? "";
    const m = context.masjids[0]?.masjid ?? null;
    if (m) {
      primaryMasjid = { id: m.id, name: m.name, masjid_code: m.masjid_code };
    }
  }

  return (
    <div className="teal-wash min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <MasjidLogo />
            </Link>
            {!configured && <Badge variant="gold" className="hidden sm:inline-flex">Local preview</Badge>}
          </div>
          <Link href="/dashboard">
            <Button variant="ghost" size="sm">
              Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
        <div>
          <h1 className="font-display text-[1.75rem] leading-tight text-brand-900">
            Masjid Onboarding &amp; Setup
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete each step to open your masjid workspace.
          </p>
        </div>

        <OnboardingWizard
          initialPhone={initialPhone}
          initialFullName={initialFullName}
          existingMasjid={primaryMasjid}
        />
      </main>
    </div>
  );
}
