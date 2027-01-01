import { ResultMarks } from "@/components/madrasa/result-marks";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { listFamilyResults } from "@/lib/data/madrasa";
import { getMobileMember } from "@/lib/data/member";
import { formatDay } from "@/lib/format";
import { resultTotal } from "@/lib/madrasa";

export default async function MobileResultsPage() {
  const { masjid, members } = await getMobileMember();
  const results = await listFamilyResults(
    masjid.id,
    members.map((m) => m.id)
  );

  return (
    <MobileShell title="Madrasa results">
      {results.length === 0 && (
        <MobileCard>
          <p className="text-slate-700">
            No madrasa results for your family yet. They appear here when the Imam or Sadar Muallim
            adds them.
          </p>
        </MobileCard>
      )}
      {results.map((r) => (
        <MobileCard key={r.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900">{r.student_name}</h2>
              <p className="text-sm text-slate-600">
                {r.class_name}, {r.exam_name}
              </p>
              <p className="text-sm text-slate-600">{formatDay(r.exam_date)}</p>
            </div>
            <p className="shrink-0 text-2xl font-bold tabular-nums text-teal-800">
              {resultTotal(r.subjects).percent}%
            </p>
          </div>
          <div className="mt-2">
            <ResultMarks subjects={r.subjects} />
          </div>
          {r.remarks && <p className="mt-2 text-sm text-slate-700">{r.remarks}</p>}
        </MobileCard>
      ))}
    </MobileShell>
  );
}
