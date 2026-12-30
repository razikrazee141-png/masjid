import { createClient } from "@/lib/supabase/server";

interface DbError {
  code?: string;
  message: string;
}

const PAGE = 1000;

/** Reads every row; the API returns at most 1,000 at a time. */
export async function readAll<T>(
  what: string,
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: DbError | null }>
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(`Could not load ${what}: ${error.message}`);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

/** A message a person can act on. The detail goes to the server log. */
export function describeError(error: DbError): string {
  if (error.code === "42501") return "Your role does not allow this.";
  if (error.code === "23505") return "This record already exists.";
  if (error.code === "23503" || error.code === "22P02") return "A linked record was not found.";
  if (error.code === "P0001") return error.message; // raised by our own functions
  console.error("Database error", error.code, error.message);
  return "Could not save. Please check the details and try again.";
}

type WriteResult = { ok: true; id: string } | { ok: false; error: string };
type Row = Record<string, unknown>;

export async function insertRow(table: string, row: Row): Promise<WriteResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).insert(row).select("id").single();
  return error ? { ok: false, error: describeError(error) } : { ok: true, id: data.id as string };
}

export async function updateRow(
  table: string,
  masjidId: string,
  id: string,
  patch: Row
): Promise<WriteResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .update(patch)
    .eq("id", id)
    .eq("masjid_id", masjidId)
    .select("id");
  if (error) return { ok: false, error: describeError(error) };
  return data.length > 0 ? { ok: true, id } : { ok: false, error: "Record not found." };
}

export async function deleteRow(
  table: string,
  masjidId: string,
  id: string
): Promise<WriteResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq("id", id)
    .eq("masjid_id", masjidId)
    .select("id");
  if (error) return { ok: false, error: describeError(error) };
  return data.length > 0 ? { ok: true, id } : { ok: false, error: "Record not found." };
}

export async function callFunction<T>(
  name: string,
  args: Row
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  return error ? { ok: false, error: describeError(error) } : { ok: true, data: data as T };
}
