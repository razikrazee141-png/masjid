import { redirect } from "next/navigation";
import { canOpen } from "@/lib/auth/access";
import { getShellContext, type ShellContext } from "@/lib/auth/shell-context";

/** For pages: returns the context, or sends the visitor somewhere they may be. */
export async function requireSection(href: string): Promise<ShellContext> {
  const ctx = await getShellContext();
  if (!ctx.signedIn) redirect(`/login?next=${encodeURIComponent(href)}`);
  if (ctx.roleCode === "jamaat_member") redirect("/mobile");
  // Signed in, but not part of any masjid yet.
  if (!ctx.masjidId) {
    if (ctx.isPlatformAdmin) redirect("/platform");
    redirect(ctx.closed ? "/mobile/not-linked" : "/onboarding");
  }
  if (!canOpen(href, ctx.permissions)) redirect("/dashboard");
  return ctx;
}

type Authorization = { ok: true; ctx: ShellContext } | { ok: false; error: string };

/** For server actions: the caller must hold at least one of `anyOf`. */
export async function authorize(...anyOf: string[]): Promise<Authorization> {
  const ctx = await getShellContext();
  if (!ctx.signedIn) return { ok: false, error: "Please sign in first." };
  if (!ctx.masjidId || !anyOf.some((p) => ctx.permissions.includes(p))) {
    return { ok: false, error: "Your role does not allow this." };
  }
  return { ok: true, ctx };
}

/** For server actions kept to the Masjid Super Admin. */
export async function authorizeSuperAdmin(): Promise<Authorization> {
  const ctx = await getShellContext();
  if (!ctx.signedIn) return { ok: false, error: "Please sign in first." };
  if (!ctx.masjidId || !ctx.isSuperAdmin) {
    return { ok: false, error: "Only a Masjid Super Admin can do this." };
  }
  return { ok: true, ctx };
}
