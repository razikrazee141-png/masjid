import { MapPin, MessageCircle, Phone } from "lucide-react";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { getMobileMember } from "@/lib/data/member";
import { initials } from "@/lib/format";
import { buildCustomWhatsappUrl } from "@/lib/whatsapp";

export default async function MobileContactPage() {
  const { masjid, committee } = await getMobileMember();

  return (
    <MobileShell title="Contact">
      <MobileCard>
        <p className="font-semibold text-slate-900">{masjid.name}</p>
        <p className="mt-1 flex items-start gap-2 text-sm text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
          {masjid.address}, {masjid.village_town}, {masjid.district} {masjid.pin_code}
        </p>
        <a
          href={`tel:${masjid.contact_number}`}
          className="mt-3 flex h-11 items-center justify-center gap-2 rounded-full bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <Phone className="h-4 w-4" />
          Call the office
        </a>
      </MobileCard>

      <h2 className="pt-1 font-bold text-slate-900">Imam and committee</h2>
      {committee.map((c) => (
        <MobileCard
          key={c.id}
          id={c.role_code === "imam" ? "imam" : undefined}
          className="flex scroll-mt-4 items-center gap-3 target:ring-2 target:ring-teal-600"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-100 font-semibold text-teal-900">
            {initials(c.full_name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug text-slate-900">{c.full_name}</p>
            <p className="text-sm text-slate-600">{c.designation}</p>
          </div>
          <a
            href={`tel:${c.phone}`}
            aria-label={`Call ${c.full_name}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-800 hover:bg-teal-100"
          >
            <Phone className="h-5 w-5" />
          </a>
          <a
            href={buildCustomWhatsappUrl(c.phone, "Assalamu Alaikum")}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp ${c.full_name}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-800 hover:bg-teal-100"
          >
            <MessageCircle className="h-5 w-5" />
          </a>
        </MobileCard>
      ))}
    </MobileShell>
  );
}
