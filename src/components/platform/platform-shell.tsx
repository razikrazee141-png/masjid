import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { SaveErrorBar } from "@/components/layout/save-error";
import { HeaderSignOutButton } from "@/components/mobile/sign-out-button";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/utils";

export function PlatformShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="teal-wash min-h-screen">
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/platform" aria-label="All masjids">
            <MasjidLogo tone="light" showText={false} className="sm:hidden" />
            <MasjidLogo tone="light" className="hidden sm:inline-flex" />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/dashboard">
              <Button
                variant="outline"
                size="sm"
                tabIndex={-1}
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                Dashboard
              </Button>
            </Link>
            <HeaderSignOutButton configured={isSupabaseConfigured()} />
          </div>
        </div>
      </header>
      <SaveErrorBar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

export function PlatformRestricted() {
  return (
    <PlatformShell>
      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <ShieldAlert className="h-6 w-6 shrink-0 text-red-600" />
          <div>
            <CardTitle>Restricted page</CardTitle>
            <CardDescription>Only the app&apos;s developer can open this.</CardDescription>
          </div>
        </CardHeader>
      </Card>
    </PlatformShell>
  );
}
