"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteResultAction, saveResultAction } from "@/app/actions/madrasa";
import { saved } from "@/components/layout/save-error";
import { ResultMarks } from "@/components/madrasa/result-marks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { formatDay } from "@/lib/format";
import { resultTotal, type MadrasaResult, type MadrasaStudent } from "@/lib/madrasa";

const OTHER = "other";
const FIRST_SUBJECTS = ["Qur'an", "Fiqh", "Urdu"];

interface FormState {
  id: string | null;
  student: string;
  student_name: string;
  class_name: string;
  exam_name: string;
  exam_date: string;
  subjects: Array<{ name: string; marks: string; max: string }>;
  remarks: string;
}

interface ResultsManagerProps {
  results: MadrasaResult[];
  students: MadrasaStudent[];
  canEdit: boolean;
  today: string;
}

export function ResultsManager({ results, students, canEdit, today }: ResultsManagerProps) {
  const router = useRouter();
  const [form, setForm] = React.useState<FormState | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const formRef = React.useRef<HTMLDivElement>(null);

  const formId = form ? form.id ?? "new" : null;
  React.useEffect(() => {
    if (formId) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [formId]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = results.filter((r) => {
    const text = `${r.student_name} ${r.class_name} ${r.exam_name}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  function openNew() {
    setError(null);
    // The next student usually sat the same exam.
    const last = results[0];
    setForm({
      id: null,
      student: students.length > 0 ? "" : OTHER,
      student_name: "",
      class_name: last?.class_name ?? "",
      exam_name: last?.exam_name ?? "",
      exam_date: last?.exam_date ?? today,
      subjects: (last?.subjects ?? FIRST_SUBJECTS.map((name) => ({ name, max: 100 }))).map((s) => ({
        name: s.name,
        marks: "",
        max: String(s.max),
      })),
      remarks: "",
    });
  }

  function openEdit(r: MadrasaResult) {
    setError(null);
    setForm({
      id: r.id,
      student: r.member_id ?? OTHER,
      student_name: r.student_name,
      class_name: r.class_name,
      exam_name: r.exam_name,
      exam_date: r.exam_date,
      subjects: r.subjects.map((s) => ({
        name: s.name,
        marks: String(s.marks),
        max: String(s.max),
      })),
      remarks: r.remarks ?? "",
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    setLoading(true);
    const chosen = students.find((s) => s.id === form.student);
    const res = await saveResultAction(form.id, {
      member_id: form.student === OTHER ? null : form.student,
      student_name: form.student === OTHER ? form.student_name : chosen?.full_name ?? form.student_name,
      class_name: form.class_name,
      exam_name: form.exam_name,
      exam_date: form.exam_date,
      subjects: form.subjects.map((s) => ({
        name: s.name,
        marks: Number(s.marks),
        max: Number(s.max),
      })),
      remarks: form.remarks,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save the result.");
      return;
    }
    setForm(null);
    router.refresh();
  }

  async function handleDelete(r: MadrasaResult) {
    if (!window.confirm(`Delete ${r.student_name}'s result for ${r.exam_name}? This cannot be undone.`)) {
      return;
    }
    if (!saved(await deleteResultAction(r.id))) return;
    if (form?.id === r.id) setForm(null);
    router.refresh();
  }

  const setSubject = (index: number, patch: Partial<FormState["subjects"][number]>) =>
    setForm(
      (f) => f && { ...f, subjects: f.subjects.map((s, i) => (i === index ? { ...s, ...patch } : s)) }
    );
  // A student who has since left the list stays selected while their result is edited.
  const missing =
    form !== null &&
    form.student !== "" &&
    form.student !== OTHER &&
    !students.some((s) => s.id === form.student);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {results.length > 0 && (
          <Input
            type="search"
            aria-label="Find a result"
            placeholder="Student, class or exam"
            className="min-w-48 flex-1 sm:max-w-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        {canEdit && !form && (
          <Button className="sm:ml-auto" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Add result
          </Button>
        )}
      </div>

      {canEdit && form && (
        <div ref={formRef} className="scroll-mt-24">
          <Card>
            <CardHeader>
              <CardTitle>{form.id ? "Change result" : "Add result"}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="r-student">Student</Label>
                    <select
                      id="r-student"
                      className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      value={form.student}
                      onChange={(e) => setForm({ ...form, student: e.target.value })}
                      required
                    >
                      <option value="">Choose a student</option>
                      {missing && <option value={form.student}>{form.student_name}</option>}
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name} (family of {s.family})
                        </option>
                      ))}
                      <option value={OTHER}>Not in the list</option>
                    </select>
                  </div>
                  {form.student === OTHER && (
                    <div className="space-y-1">
                      <Label htmlFor="r-name">Student name</Label>
                      <Input
                        id="r-name"
                        value={form.student_name}
                        onChange={(e) => setForm({ ...form, student_name: e.target.value })}
                        required
                      />
                      <p className="text-xs text-slate-600">
                        The family cannot see this result. Once the office registers the child, change it and
                        choose them from the list.
                      </p>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor="r-class">Class</Label>
                    <Input
                      id="r-class"
                      value={form.class_name}
                      onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="r-exam">Exam</Label>
                    <Input
                      id="r-exam"
                      placeholder="Annual exam"
                      value={form.exam_name}
                      onChange={(e) => setForm({ ...form, exam_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="r-date">Exam date</Label>
                    <Input
                      id="r-date"
                      type="date"
                      value={form.exam_date}
                      onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <fieldset className="space-y-2">
                  <legend className="mb-2 text-sm font-medium text-slate-800">Marks</legend>
                  <div
                    aria-hidden="true"
                    className="grid grid-cols-[1fr_4.5rem_4.5rem_2.5rem] gap-2 text-xs text-slate-600"
                  >
                    <span>Subject</span>
                    <span>Marks</span>
                    <span>Out of</span>
                  </div>
                  {form.subjects.map((s, i) => (
                    <div key={i} className="grid grid-cols-[1fr_4.5rem_4.5rem_2.5rem] gap-2">
                      <Input
                        aria-label={`Subject ${i + 1}`}
                        value={s.name}
                        onChange={(e) => setSubject(i, { name: e.target.value })}
                        required
                      />
                      <Input
                        aria-label={`Marks for ${s.name || `subject ${i + 1}`}`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min={0}
                        max={s.max || undefined}
                        value={s.marks}
                        onChange={(e) => setSubject(i, { marks: e.target.value })}
                        required
                      />
                      <Input
                        aria-label={`Total marks for ${s.name || `subject ${i + 1}`}`}
                        type="number"
                        inputMode="numeric"
                        step="any"
                        min={1}
                        max={1000}
                        value={s.max}
                        onChange={(e) => setSubject(i, { max: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${s.name || `subject ${i + 1}`}`}
                        disabled={form.subjects.length === 1}
                        onClick={() =>
                          setForm({ ...form, subjects: form.subjects.filter((_, n) => n !== i) })
                        }
                        className="flex h-10 cursor-pointer items-center justify-center rounded-lg text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={form.subjects.length >= 20}
                    onClick={() =>
                      setForm({
                        ...form,
                        subjects: [...form.subjects, { name: "", marks: "", max: "100" }],
                      })
                    }
                  >
                    <Plus className="h-4 w-4" />
                    Add subject
                  </Button>
                </fieldset>

                <div className="space-y-1">
                  <Label htmlFor="r-remarks">Remarks (optional)</Label>
                  <Input
                    id="r-remarks"
                    maxLength={500}
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setForm(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? "Saving…" : "Save result"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {shown.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-600">
            {results.length > 0
              ? "No result matches your search."
              : canEdit
              ? "No results yet. Press Add result to enter the first one."
              : "No results yet. The Imam or Sadar Muallim adds them."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <Card key={r.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-brand-900">{r.student_name}</h2>
                    <p className="text-sm text-slate-600">
                      {r.class_name}, {r.exam_name}
                    </p>
                    <p className="text-sm text-slate-600">{formatDay(r.exam_date)}</p>
                  </div>
                  <Badge variant="brand">{resultTotal(r.subjects).percent}%</Badge>
                </div>
                <ResultMarks subjects={r.subjects} />
                {r.remarks && <p className="text-sm text-slate-700">{r.remarks}</p>}
                {canEdit && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                      <Pencil className="h-4 w-4" />
                      Change
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-700 hover:bg-red-50"
                      onClick={() => handleDelete(r)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
