import { z } from "zod";

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} is required.`)
    .max(max, `${label} is too long.`);

export const madrasaResultSchema = z.object({
  /** Null when the student's family is not registered. */
  member_id: z.string().min(1).nullable(),
  student_name: text("Student name", 2, 120),
  class_name: text("Class", 1, 60),
  exam_name: text("Exam", 2, 100),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the exam date."),
  subjects: z
    .array(
      z
        .object({
          name: text("Subject name", 1, 60),
          marks: z.number({ error: "Enter the marks for every subject." }).min(0, "Marks cannot be negative."),
          max: z
            .number({ error: "Enter the total marks for every subject." })
            .min(1, "Total marks must be at least 1.")
            .max(1000, "Total marks can be at most 1000."),
        })
        .refine((s) => s.marks <= s.max, "Marks cannot be more than the total for the subject.")
    )
    .min(1, "Add at least one subject.")
    .max(20, "Add at most 20 subjects."),
  remarks: z.string().trim().max(500, "Remarks are too long."),
});

export type MadrasaResultInput = z.infer<typeof madrasaResultSchema>;
