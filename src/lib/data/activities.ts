import { readAll } from "@/lib/data/db";
import {
  getPhase3State,
  getPrayerScheduleForMasjid,
  type DemoAnnouncement,
  type DemoEvent,
  type DemoMeeting,
  type DemoPrayerSchedule,
  type DemoTask,
} from "@/lib/demo/phase3-store";
import { createClient } from "@/lib/supabase/server";
import { fromTimestamp, today } from "@/lib/time";
import { isSupabaseConfigured } from "@/lib/utils";

/** `isSet` is false until the masjid saves its own times; the rest are then only a starting point. */
export type PrayerSchedule = DemoPrayerSchedule & { isSet: boolean };

export async function getPrayerSchedule(masjidId: string): Promise<PrayerSchedule> {
  if (!isSupabaseConfigured()) {
    return { ...getPrayerScheduleForMasjid(masjidId), isSet: true };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prayer_timings")
    .select("*")
    .eq("masjid_id", masjidId)
    .lte("effective_date", today())
    .order("effective_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load prayer times: ${error.message}`);
  return data ? { ...data, isSet: true } : { ...getPrayerScheduleForMasjid(masjidId), isSet: false };
}

export async function listEvents(
  masjidId: string,
  options: { upcoming?: boolean } = {}
): Promise<DemoEvent[]> {
  if (!isSupabaseConfigured()) {
    return getPhase3State().events.filter((e) => e.masjid_id === masjidId);
  }
  const supabase = await createClient();
  const rows = await readAll<Omit<DemoEvent, "date" | "time"> & { starts_at: string }>(
    "events",
    (from, to) => {
      let query = supabase.from("events").select("*").eq("masjid_id", masjidId);
      if (options.upcoming) query = query.gte("starts_at", `${today()}T00:00:00+05:30`);
      return query
        .order("starts_at", { ascending: Boolean(options.upcoming) })
        .order("id")
        .range(from, to);
    }
  );
  return rows.map((e) => ({ ...e, venue: e.venue ?? "", ...fromTimestamp(e.starts_at) }));
}

export async function listAnnouncements(masjidId: string): Promise<DemoAnnouncement[]> {
  if (!isSupabaseConfigured()) {
    return getPhase3State().announcements.filter((a) => a.masjid_id === masjidId);
  }
  const supabase = await createClient();
  return readAll("announcements", (from, to) =>
    supabase
      .from("announcements")
      .select("*")
      .eq("masjid_id", masjidId)
      .order("published_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
}

export async function listMeetings(masjidId: string): Promise<DemoMeeting[]> {
  if (!isSupabaseConfigured()) {
    return getPhase3State().meetings.filter((m) => m.masjid_id === masjidId);
  }
  const supabase = await createClient();
  const rows = await readAll<Omit<DemoMeeting, "date" | "time"> & { scheduled_at: string }>(
    "meetings",
    (from, to) =>
      supabase
        .from("committee_meetings")
        .select("*")
        .eq("masjid_id", masjidId)
        .order("scheduled_at", { ascending: false })
        .order("id")
        .range(from, to)
  );
  return rows.map((m) => ({ ...m, venue: m.venue ?? "", ...fromTimestamp(m.scheduled_at) }));
}

/** With Supabase, the database already limits people without committee access to their own tasks. */
export async function listTasks(masjidId: string): Promise<DemoTask[]> {
  if (!isSupabaseConfigured()) {
    return getPhase3State().tasks.filter((t) => t.masjid_id === masjidId);
  }
  const supabase = await createClient();
  return readAll("tasks", (from, to) =>
    supabase
      .from("tasks")
      .select("*")
      .eq("masjid_id", masjidId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
}
