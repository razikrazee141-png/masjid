import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { getPrayerSchedule } from "@/lib/data/activities";
import { getMobileMember } from "@/lib/data/member";

export default async function MobilePrayerPage() {
  const { masjid } = await getMobileMember();
  const p = await getPrayerSchedule(masjid.id);

  if (!p.isSet) {
    return (
      <MobileShell title="Prayer times">
        <MobileCard>
          <p className="text-slate-700">Your masjid has not published its prayer times yet.</p>
        </MobileCard>
      </MobileShell>
    );
  }

  const rows = [
    { name: "Fajr", adhan: p.fajr_adhan, iqamah: p.fajr_iqamah },
    { name: "Dhuhr", adhan: p.dhuhr_adhan, iqamah: p.dhuhr_iqamah },
    { name: "Asr", adhan: p.asr_adhan, iqamah: p.asr_iqamah },
    { name: "Maghrib", adhan: p.maghrib_adhan, iqamah: p.maghrib_iqamah },
    { name: "Isha", adhan: p.isha_adhan, iqamah: p.isha_iqamah },
  ];

  return (
    <MobileShell title="Prayer times">
      <MobileCard className="py-2">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-slate-600">
              <th className="py-2 font-normal">Prayer</th>
              <th className="py-2 text-right font-normal">Adhan</th>
              <th className="py-2 text-right font-normal">Iqamah</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row" className="py-3.5 text-left font-semibold text-slate-900">
                  {r.name}
                </th>
                <td className="py-3.5 text-right text-slate-600">{r.adhan}</td>
                <td className="py-3.5 text-right font-bold text-teal-800">{r.iqamah}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </MobileCard>

      <section
        id="jumuah"
        className="scroll-mt-4 rounded-2xl bg-linear-to-br from-teal-800 to-teal-600 p-5 text-white shadow-[0_4px_14px_rgb(15_90_85/0.25)]"
      >
        <h2 className="text-lg font-bold">Jumu&apos;ah</h2>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Adhan", time: p.jumuah_adhan },
            { label: "Khutbah", time: p.jumuah_khutbah },
            { label: "Salah", time: p.jumuah_salah },
          ].map((j) => (
            <div key={j.label} className="rounded-xl bg-white/15 px-1 py-2.5">
              <dt className="text-xs text-teal-50">{j.label}</dt>
              <dd className="mt-0.5 text-sm font-bold tabular-nums">{j.time}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-teal-50">
          Imam {p.imam_name}
          <br />
          Muazzin {p.muazzin_name}
        </p>
      </section>
    </MobileShell>
  );
}
