import Link from "next/link";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { OtpLoginForm } from "@/components/auth/otp-login-form";
import { getLocalTestAccount } from "@/lib/auth/local-test";
import { getDemoState } from "@/lib/demo/store";
import { isSupabaseConfigured } from "@/lib/utils";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const safeNext =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/dashboard"; // sends anyone without a masjid on to registration

  const sampleAccounts = configured
    ? []
    : [
        ...getDemoState()
        .committee.filter((c) => c.is_active)
        .map((c) => ({ label: c.designation, phone: c.phone })),
        ...getDemoState()
          .households.slice(0, 1)
          .map((h) => ({ label: "Jamaat member", phone: h.phone ?? "" })),
      ];

  return (
    <div className="teal-wash grid min-h-screen lg:grid-cols-2">
      <div className="islamic-pattern-dark hidden flex-col justify-between p-12 text-white lg:flex">
        <Link href="/">
          <MasjidLogo tone="light" />
        </Link>
        <p className="max-w-md font-display text-4xl leading-tight">
          Look after the people, and let the records look after themselves.
        </p>
        <p className="text-sm text-brand-100">
          For masjid committees and their Jamaat
        </p>
      </div>

      <main className="flex flex-col justify-center px-4 py-12 sm:px-8">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="mb-12 inline-block lg:hidden">
            <MasjidLogo />
          </Link>
          <h1 className="font-display text-3xl leading-tight text-brand-900">Sign in</h1>
          <p className="mb-8 mt-2 text-slate-600">
            {configured
              ? "We’ll text a code to your mobile. New masjids register here too."
              : "New masjids register here too."}
          </p>
          <OtpLoginForm
            configured={configured}
            nextPath={safeNext}
            sampleAccounts={sampleAccounts}
            localTestPhone={configured ? getLocalTestAccount()?.phone : undefined}
          />
        </div>
      </main>
    </div>
  );
}
