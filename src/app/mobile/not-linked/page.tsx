import Link from "next/link";
import { redirect } from "next/navigation";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileSignOutButton } from "@/components/mobile/sign-out-button";
import type { ClosedReason } from "@/lib/auth/access";
import { getShellContext } from "@/lib/auth/shell-context";

function closedMessage(reason: ClosedReason, masjidName: string) {
  switch (reason) {
    case "term_ended":
      return {
        title: "Your term has ended",
        text: `Your committee term at ${masjidName} is over. If you are continuing, ask the masjid office to set a new date.`,
      };
    case "suspended":
      return {
        title: `${masjidName} is suspended`,
        text: "Its records are safe, but nobody can open them for now. The masjid office can contact the platform administrator.",
      };
    case "awaiting_approval":
      return {
        title: "Waiting for approval",
        text: `Your request to register ${masjidName} has been sent. The app opens as soon as the app administrator approves it.`,
      };
    case "declined":
      return {
        title: "Registration not approved",
        text: `The app administrator did not approve ${masjidName}. Contact them if you have questions, or send a new request with corrected details.`,
      };
    case "removed":
      return {
        title: "You no longer have access",
        text: `You are not on the committee${masjidName ? ` of ${masjidName}` : ""} any more. If that is a mistake, ask the masjid office.`,
      };
  }
}

/** Signed in, but with no masjid to open: not registered, or access has ended. */
export default async function NotLinkedPage() {
  const ctx = await getShellContext();
  if (!ctx.signedIn) redirect("/login?next=/mobile");
  if (ctx.masjidId) redirect("/mobile");
  const closed = ctx.closed ? closedMessage(ctx.closed.reason, ctx.closed.masjidName) : null;

  return (
    <main className="flex min-h-screen justify-center bg-linear-to-b from-teal-100 to-white px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <MasjidLogo />
        <MobileCard className="space-y-3 p-5">
          <h1 className="text-xl font-bold text-slate-900">
            {closed?.title ?? "Your number isn't registered yet"}
          </h1>
          <p className="text-slate-700">
            {closed?.text ??
              `Ask your masjid office to add your family with the mobile number you signed in with${
                ctx.userPhone ? `, ending ${ctx.userPhone.slice(-4)}` : ""
              }. Then check again here.`}
          </p>
          <Link
            href="/mobile"
            className="flex h-12 items-center justify-center rounded-full bg-teal-700 font-semibold text-white hover:bg-teal-800"
          >
            Check again
          </Link>
          {(!closed || ctx.closed?.reason === "removed" || ctx.closed?.reason === "declined") && (
            <Link
              href="/onboarding"
              className="flex h-12 items-center justify-center rounded-full font-semibold text-teal-800 hover:bg-teal-50"
            >
              Register a new masjid
            </Link>
          )}
        </MobileCard>
        <MobileSignOutButton configured={ctx.configured} />
      </div>
    </main>
  );
}
