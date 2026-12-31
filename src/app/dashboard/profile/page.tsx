import Link from "next/link";
import { Check } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireSection } from "@/lib/auth/guard";
import { getOfficeTerm } from "@/lib/data/people";
import { ALL_PERMISSIONS } from "@/lib/demo/constants";

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function ProfilePage() {
  const ctx = await requireSection("/dashboard/profile");
  const term = ctx.configured
    ? await getOfficeTerm(ctx.officeId)
    : { start: ctx.termStart, end: ctx.termEnd };
  const start = formatDate(term.start);
  const end = formatDate(term.end);

  const details = [
    { label: "Mobile number", value: ctx.userPhone },
    { label: "Masjid", value: `${ctx.masjidName}, ${ctx.masjidLocation}` },
    { label: "Responsibilities", value: ctx.responsibilities },
    { label: "Term", value: start && end ? `${start} to ${end}` : start ? `Since ${start}` : null },
  ].filter((d) => d.value);
  const allowed = ALL_PERMISSIONS.filter((p) => ctx.permissions.includes(p.code));

  return (
    <AdminShell
      masjidName={ctx.masjidName}
      masjidCode={ctx.masjidCode}
      userRoleLabel={ctx.userRoleLabel}
      userName={ctx.userName}
      isPlatformAdmin={ctx.isPlatformAdmin}
      permissions={ctx.permissions}
      masjidOptions={ctx.masjidOptions}
      supabaseConfigured={ctx.configured}
    >
      <div className="max-w-4xl space-y-6">
        <section className="islamic-pattern-dark rounded-lg p-6 text-white sm:p-8">
          <p className="text-gold-400">{ctx.userRoleLabel}</p>
          <h1 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{ctx.userName}</h1>
        </section>

        <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-slate-200">
                {details.map((d) => (
                  <div key={d.label} className="py-3 first:pt-0 last:pb-0">
                    <dt className="text-sm text-slate-600">{d.label}</dt>
                    <dd className="mt-0.5 text-slate-900">{d.value}</dd>
                  </div>
                ))}
              </dl>
              {ctx.configured && (
                <Link
                  href="/password"
                  className="mt-4 inline-block font-semibold text-teal-800 hover:underline"
                >
                  Change password
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What you can do</CardTitle>
              <CardDescription>The committee sets this for each office.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {allowed.map((p) => (
                  <li key={p.code} className="flex items-center gap-2 text-sm text-slate-800">
                    <Check className="h-4 w-4 shrink-0 text-brand-700" />
                    {p.label}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
