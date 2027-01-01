export interface MadrasaSubject {
  name: string;
  marks: number;
  max: number;
}

export interface MadrasaResult {
  id: string;
  masjid_id: string;
  member_id: string | null;
  student_name: string;
  class_name: string;
  exam_name: string;
  exam_date: string;
  subjects: MadrasaSubject[];
  remarks: string | null;
}

export interface MadrasaStudent {
  id: string;
  full_name: string;
  /** Head of the family, to tell apart children with the same name. */
  family: string;
}

/** Marks can have halves, so the sum is rounded to two decimals. */
export function resultTotal(subjects: MadrasaSubject[]) {
  const sum = (key: "marks" | "max") =>
    Math.round(subjects.reduce((n, s) => n + s[key], 0) * 100) / 100;
  const marks = sum("marks");
  const max = sum("max");
  return { marks, max, percent: max > 0 ? Math.round((marks / max) * 100) : 0 };
}
