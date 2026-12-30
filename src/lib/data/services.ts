import { readAll } from "@/lib/data/db";
import {
  getPhase5State,
  type DemoJobSeeker,
  type DemoMaintenance,
  type DemoMarriage,
  type DemoProperty,
  type DemoScholarship,
  type DemoWelfare,
} from "@/lib/demo/phase5-store";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";

async function list<T extends { masjid_id: string }>(
  table: string,
  masjidId: string,
  sample: () => T[]
): Promise<T[]> {
  if (!isSupabaseConfigured()) return sample().filter((row) => row.masjid_id === masjidId);
  const supabase = await createClient();
  return readAll<T>(table.replaceAll("_", " "), (from, to) =>
    supabase
      .from(table)
      .select("*")
      .eq("masjid_id", masjidId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
}

export const listScholarships = (masjidId: string) =>
  list<DemoScholarship>("scholarship_applications", masjidId, () => getPhase5State().scholarships);
export const listWelfare = (masjidId: string) =>
  list<DemoWelfare>("welfare_applications", masjidId, () => getPhase5State().welfare);
export const listMarriages = (masjidId: string) =>
  list<DemoMarriage>("marriage_applications", masjidId, () => getPhase5State().marriages);
export const listJobSeekers = (masjidId: string) =>
  list<DemoJobSeeker>("employment_records", masjidId, () => getPhase5State().jobSeekers);
export const listProperties = (masjidId: string) =>
  list<DemoProperty>("properties", masjidId, () => getPhase5State().properties);
export const listMaintenance = (masjidId: string) =>
  list<DemoMaintenance>("maintenance_requests", masjidId, () => getPhase5State().maintenance);
