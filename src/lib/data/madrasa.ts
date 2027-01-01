import type { ShellContext } from "@/lib/auth/shell-context";
import { readAll } from "@/lib/data/db";
import { getDemoState } from "@/lib/demo/store";
import type { MadrasaResult, MadrasaStudent } from "@/lib/madrasa";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";

const g = globalThis as typeof globalThis & { __nextgenMadrasaResults?: MadrasaResult[] };

/** Sample data only. */
export function getSampleResults(): MadrasaResult[] {
  if (!g.__nextgenMadrasaResults) {
    const child = getDemoState().members.find((m) => m.relationship === "Son");
    g.__nextgenMadrasaResults = child
      ? [
          {
            id: "result-demo-1",
            masjid_id: child.masjid_id,
            member_id: child.id,
            student_name: child.full_name,
            class_name: "Class 3",
            exam_name: "Half-yearly exam",
            exam_date: "2026-11-15",
            subjects: [
              { name: "Qur'an", marks: 88, max: 100 },
              { name: "Fiqh", marks: 76, max: 100 },
              { name: "Urdu", marks: 81, max: 100 },
            ],
            remarks: "Good progress in recitation.",
          },
        ]
      : [];
  }
  return g.__nextgenMadrasaResults;
}

/** Only the Imam and the Sadar Muallim. No permission or other role opens this. */
export async function canEditResults(ctx: ShellContext): Promise<boolean> {
  if (!ctx.masjidId) return false;
  if (!ctx.configured) return ctx.roleCode === "imam" || ctx.roleCode === "sadar_muallim";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("can_edit_results", { p_masjid_id: ctx.masjidId });
  return !error && data === true;
}

export async function listResults(masjidId: string): Promise<MadrasaResult[]> {
  if (!isSupabaseConfigured()) {
    return getSampleResults()
      .filter((r) => r.masjid_id === masjidId)
      .sort((a, b) => b.exam_date.localeCompare(a.exam_date));
  }
  const supabase = await createClient();
  return readAll<MadrasaResult>("madrasa results", (from, to) =>
    supabase
      .from("madrasa_results")
      .select("*")
      .eq("masjid_id", masjidId)
      .order("exam_date", { ascending: false })
      .order("student_name")
      .order("id")
      .range(from, to)
  );
}

/** Results of the given family members, newest first. */
export async function listFamilyResults(
  masjidId: string,
  memberIds: string[]
): Promise<MadrasaResult[]> {
  if (memberIds.length === 0) return [];
  if (!isSupabaseConfigured()) {
    return (await listResults(masjidId)).filter(
      (r) => r.member_id !== null && memberIds.includes(r.member_id)
    );
  }
  const supabase = await createClient();
  return readAll<MadrasaResult>("madrasa results", (from, to) =>
    supabase
      .from("madrasa_results")
      .select("*")
      .eq("masjid_id", masjidId)
      .in("member_id", memberIds)
      .order("exam_date", { ascending: false })
      .order("id")
      .range(from, to)
  );
}

/** Children of registered families, names only. */
export async function listStudents(masjidId: string): Promise<MadrasaStudent[]> {
  if (!isSupabaseConfigured()) {
    const { members, households } = getDemoState();
    return members
      .filter(
        (m) =>
          m.masjid_id === masjidId &&
          !m.is_head &&
          !["Head", "Spouse", "Parent"].includes(m.relationship)
      )
      .map((m) => ({
        id: m.id,
        full_name: m.full_name,
        family: households.find((h) => h.id === m.household_id)?.head_of_family ?? "",
      }));
  }
  const supabase = await createClient();
  return readAll<MadrasaStudent>("students", (from, to) =>
    supabase.rpc("list_madrasa_students", { p_masjid_id: masjidId }).range(from, to)
  );
}
