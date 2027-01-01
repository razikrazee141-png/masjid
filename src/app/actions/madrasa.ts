"use server";

import { revalidatePath } from "next/cache";
import { getShellContext } from "@/lib/auth/shell-context";
import { deleteRow, insertRow, updateRow } from "@/lib/data/db";
import { canEditResults, getSampleResults, listStudents } from "@/lib/data/madrasa";
import { isSupabaseConfigured } from "@/lib/utils";
import { madrasaResultSchema, type MadrasaResultInput } from "@/lib/validation/madrasa";
import type { ActionResult } from "./onboarding";

async function editor() {
  const ctx = await getShellContext();
  if (!ctx.signedIn) return { ok: false as const, error: "Please sign in first." };
  if (!(await canEditResults(ctx))) {
    return { ok: false as const, error: "Only the Imam or Sadar Muallim can change results." };
  }
  return { ok: true as const, masjidId: ctx.masjidId };
}

function refresh() {
  revalidatePath("/dashboard/madrasa");
  revalidatePath("/mobile", "layout");
}

/** Adds a result, or changes the one with this id. */
export async function saveResultAction(
  id: string | null,
  input: MadrasaResultInput
): Promise<ActionResult> {
  const auth = await editor();
  if (!auth.ok) return auth;
  const parsed = madrasaResultSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }
  const row = { ...parsed.data, remarks: parsed.data.remarks || null };

  if (isSupabaseConfigured()) {
    const saved = id
      ? await updateRow("madrasa_results", auth.masjidId, id, row)
      : await insertRow("madrasa_results", { masjid_id: auth.masjidId, ...row });
    if (!saved.ok) {
      return saved.error === "This record already exists."
        ? { ok: false, error: "This student already has a result for that exam and date." }
        : saved;
    }
  } else {
    const student = (await listStudents(auth.masjidId)).find((s) => s.id === row.member_id);
    if (row.member_id && !student) {
      return { ok: false, error: "This student was not found in your masjid." };
    }
    if (student) row.student_name = student.full_name;
    const results = getSampleResults();
    if (id) {
      const existing = results.find((r) => r.id === id && r.masjid_id === auth.masjidId);
      if (!existing) return { ok: false, error: "Record not found." };
      Object.assign(existing, row);
    } else {
      results.unshift({ id: `result-${Date.now()}`, masjid_id: auth.masjidId, ...row });
    }
  }
  refresh();
  return { ok: true };
}

export async function deleteResultAction(id: string): Promise<ActionResult> {
  const auth = await editor();
  if (!auth.ok) return auth;
  if (isSupabaseConfigured()) {
    const removed = await deleteRow("madrasa_results", auth.masjidId, id);
    if (!removed.ok) return removed;
  } else {
    const results = getSampleResults();
    const index = results.findIndex((r) => r.id === id && r.masjid_id === auth.masjidId);
    if (index < 0) return { ok: false, error: "Record not found." };
    results.splice(index, 1);
  }
  refresh();
  return { ok: true };
}
