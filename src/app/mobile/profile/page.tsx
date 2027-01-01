import Link from "next/link";
import { BookOpenCheck, ChevronRight, IdCard, KeyRound, LayoutDashboard, ReceiptIndianRupee } from "lucide-react";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { MobileSignOutButton } from "@/components/mobile/sign-out-button";
import { getShellContext } from "@/lib/auth/shell-context";
import { getMobileMember } from "@/lib/data/member";
import { initials } from "@/lib/format";

export default async function MobileProfilePage() {
  const [{ masjid, household, name, phone, isSample }, ctx] = await Promise.all([
    getMobileMember(),
    getShellContext(),
  ]);
  const details = [
    { label: "Mobile", value: phone },
    { label: "Household", value: household?.household_code },
    { label: "Address", value: household?.address },
    { label: "Area", value: household?.ward_area },
    { label: "Masjid", value: masjid.name },
  ].filter((d) => d.value);
  const links = [
    { href: "/mobile/family#id", label: "Digital ID", icon: IdCard, show: true },
    { href: "/mobile/dues", label: "Dues and receipts", icon: ReceiptIndianRupee, show: true },
    { href: "/mobile/results", label: "Madrasa results", icon: BookOpenCheck, show: true },
    { href: "/password", label: "Change password", icon: KeyRound, show: ctx.configured },
    // Only people who hold an office get a way into the office side.
    {
      href: "/dashboard",
      label: "Masjid office",
      icon: LayoutDashboard,
      show: ctx.roleCode !== null && ctx.roleCode !== "jamaat_member",
    },
  ].filter((l) => l.show);

  return (
    <MobileShell title="Profile">
      <div className="flex flex-col items-center py-2 text-center">
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-teal-800 text-3xl font-semibold text-white ring-4 ring-white">
          {initials(name)}
        </span>
        <p className="mt-3 text-xl font-bold text-slate-900">{name}</p>
        {isSample && <p className="text-sm text-slate-600">Sample member</p>}
      </div>

      <MobileCard className="py-1">
        <dl className="divide-y divide-slate-200">
          {details.map((d) => (
            <div key={d.label} className="flex justify-between gap-6 py-3 text-sm">
              <dt className="text-slate-600">{d.label}</dt>
              <dd className="text-right font-medium text-slate-900">{d.value}</dd>
            </div>
          ))}
        </dl>
      </MobileCard>

      <MobileCard className="divide-y divide-slate-200 py-1">
        {links.map((l) => {
          const Icon = l.icon;
          return (
            <Link key={l.href} href={l.href} className="flex h-13 items-center gap-3 text-slate-900">
              <Icon className="h-5 w-5 text-teal-700" />
              <span className="flex-1">{l.label}</span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </Link>
          );
        })}
      </MobileCard>

      {ctx.signedIn && <MobileSignOutButton configured={ctx.configured} />}
    </MobileShell>
  );
}
