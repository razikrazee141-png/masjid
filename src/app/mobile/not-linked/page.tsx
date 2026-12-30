import Link from "next/link";
import { redirect } from "next/navigation";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileSignOutButton } from "@/components/mobile/sign-out-button";
import { getShellContext } from "@/lib/auth/shell-context";

/** Signed in, but the number is on no masjid's register. */
export default async function NotLinkedPage() {
  const ctx = await getShellContext();
  if (!ctx.signedIn) redirect("/login?next=/mobile");
  if (ctx.masjidId) redirect("/mobile");

  return (
    <main className="flex min-h-screen justify-center bg-linear-to-b from-teal-100 to-white px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <MasjidLogo />
        <MobileCard className="space-y-3 p-5">
          <h1 className="text-xl font-bold text-slate-900">Your number isn&apos;t registered yet</h1>
          <p className="text-slate-700">
            Ask your masjid office to add your family with the mobile number you signed in with
            {ctx.userPhone ? `, ending ${ctx.userPhone.slice(-4)}` : ""}. Then check again here.
          </p>
          <Link
            href="/mobile"
            className="flex h-12 items-center justify-center rounded-full bg-teal-700 font-semibold text-white hover:bg-teal-800"
          >
            Check again
          </Link>
          <Link
            href="/onboarding"
            className="flex h-12 items-center justify-center rounded-full font-semibold text-teal-800 hover:bg-teal-50"
          >
            Register a new masjid
          </Link>
        </MobileCard>
        <MobileSignOutButton configured={ctx.configured} />
      </div>
    </main>
  );
}
