import { QrMatrix } from "@/components/digital-id/qr-matrix";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { Badge } from "@/components/ui/badge";
import { getMobileMember } from "@/lib/data/member";
import { initials } from "@/lib/format";

export default async function MobileFamilyPage() {
  const { masjid, household, members, me, idCard } = await getMobileMember();

  return (
    <MobileShell title="My family">
      {me && (
        <section
          id="id"
          aria-label="Digital Jamaat ID"
          className="scroll-mt-4 overflow-hidden rounded-2xl bg-linear-to-br from-teal-800 to-teal-600 p-5 text-white shadow-[0_4px_14px_rgb(15_90_85/0.25)]"
        >
          <p className="text-sm text-teal-50">{masjid.name}</p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-tight">{me.full_name}</p>
              <p className="mt-1 text-sm text-teal-50">Household {household?.household_code}</p>
              <p className="text-sm text-teal-50">
                {idCard ? idCard.card_number : "Digital ID not issued yet"}
              </p>
            </div>
            {idCard && <QrMatrix value={idCard.qr_token} size={92} />}
          </div>
        </section>
      )}

      {household ? (
        <h2 className="pt-1 font-bold text-slate-900">Members</h2>
      ) : (
        <MobileCard>
          <p className="text-slate-700">
            No family is registered under your number. Ask the masjid office to add it.
          </p>
        </MobileCard>
      )}
      {members.map((m) => (
        <MobileCard key={m.id} className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-100 font-semibold text-teal-900">
            {initials(m.full_name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">{m.full_name}</p>
            <p className="text-sm text-slate-600">
              {[m.is_head ? null : m.relationship, m.occupation ?? m.education_level]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          {m.is_head && <Badge variant="success">Head</Badge>}
        </MobileCard>
      ))}
    </MobileShell>
  );
}
