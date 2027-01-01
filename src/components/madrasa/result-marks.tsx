import { resultTotal, type MadrasaSubject } from "@/lib/madrasa";

/** Marks for each subject, with the total. */
export function ResultMarks({ subjects }: { subjects: MadrasaSubject[] }) {
  const total = resultTotal(subjects);
  return (
    <dl className="divide-y divide-slate-200 text-sm">
      {subjects.map((s, i) => (
        <div key={i} className="flex justify-between gap-4 py-2">
          <dt className="min-w-0 text-slate-700">{s.name}</dt>
          <dd className="shrink-0 tabular-nums text-slate-900">
            {s.marks} / {s.max}
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 py-2 font-semibold text-slate-900">
        <dt>Total</dt>
        <dd className="shrink-0 tabular-nums">
          {total.marks} / {total.max}
        </dd>
      </div>
    </dl>
  );
}
