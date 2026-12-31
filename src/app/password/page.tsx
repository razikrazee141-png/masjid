import { redirect } from "next/navigation";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { PasswordForm } from "@/components/auth/password-form";
import { MobileSignOutButton } from "@/components/mobile/sign-out-button";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";

/** Does not use getTenantContext: that sends people with a first password here. */
export default async function PasswordPage() {
  if (!isSupabaseConfigured()) redirect("/dashboard");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/password");
  const { data: isFirst } = await supabase.rpc("must_change_password");

  return (
    <main className="teal-wash flex min-h-screen justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <MasjidLogo />
        <div>
          <h1 className="font-display text-3xl leading-tight text-brand-900">
            {isFirst ? "Choose your password" : "Change password"}
          </h1>
          <p className="mt-2 text-slate-600">
            {isFirst
              ? "Replace the one you were given with one only you know."
              : "You will use the new one next time you sign in."}
          </p>
        </div>
        <PasswordForm />
        {isFirst ? <MobileSignOutButton configured /> : null}
      </div>
    </main>
  );
}
