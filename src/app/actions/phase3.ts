"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/guard";
import { deleteRow, describeError, insertRow, updateRow } from "@/lib/data/db";
import { listTasks } from "@/lib/data/activities";
import { getPhase3State } from "@/lib/demo/phase3-store";
import {
  announcementSchema,
  eventSchema,
  meetingSchema,
  prayerScheduleSchema,
  taskSchema,
  type AnnouncementInput,
  type EventInput,
  type MeetingInput,
  type PrayerScheduleInput,
  type TaskInput,
} from "@/lib/validation/phase3";
import { createClient } from "@/lib/supabase/server";
import { today, toTimestamp } from "@/lib/time";
import { isSupabaseConfigured } from "@/lib/utils";
import type { ActionResult } from "./onboarding";

export async function updatePrayerScheduleAction(
  input: PrayerScheduleInput
): Promise<ActionResult> {
  const auth = await authorize("prayer.manage");
  if (!auth.ok) return auth;

  const parsed = prayerScheduleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid prayer timings." };
  }

  const { masjidId } = auth.ctx;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("prayer_timings")
      .upsert(
        { masjid_id: masjidId, effective_date: today(), ...parsed.data },
        { onConflict: "masjid_id,effective_date" }
      );
    if (error) return { ok: false, error: describeError(error) };
  } else {
    getPhase3State().prayerSchedules[masjidId] = {
      masjid_id: masjidId,
      ...parsed.data,
      updated_at: new Date().toISOString(),
    };
  }

  revalidatePath("/dashboard/prayer");
  revalidatePath("/dashboard");
  revalidatePath("/mobile", "layout");
  return { ok: true };
}

export async function createEventAction(
  input: EventInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("prayer.manage", "announcements.manage");
  if (!auth.ok) return auth;

  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid event details." };
  }

  const { masjidId } = auth.ctx;
  const at = toTimestamp(parsed.data.date, parsed.data.time);
  if (!at) return { ok: false, error: "Enter the time like 06:30 PM." };
  const row = {
    masjid_id: masjidId,
    title: parsed.data.title,
    description: parsed.data.description || null,
    category: parsed.data.category,
    speaker: parsed.data.speaker || null,
    venue: parsed.data.venue,
  };
  let id = `evt-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("events", { ...row, starts_at: at });
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase3State().events.unshift({
      id,
      ...row,
      date: parsed.data.date,
      time: parsed.data.time,
      created_at: new Date().toISOString(),
    });
  }

  revalidatePath("/dashboard/prayer");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const auth = await authorize("prayer.manage", "announcements.manage");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const removed = await deleteRow("events", auth.ctx.masjidId, eventId);
    if (!removed.ok) return removed;
  } else {
    const state = getPhase3State();
    state.events = state.events.filter((e) => e.id !== eventId);
  }
  revalidatePath("/dashboard/prayer");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function createAnnouncementAction(
  input: AnnouncementInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("announcements.manage");
  if (!auth.ok) return auth;

  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid announcement." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    title: parsed.data.title,
    body: parsed.data.body,
    priority: parsed.data.priority,
    target_audience: parsed.data.target_audience,
    channels: parsed.data.channels,
  };
  let id = `ann-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("announcements", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase3State().announcements.unshift({
      id,
      ...row,
      published_at: new Date().toISOString(),
    });
  }

  revalidatePath("/dashboard/communication");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  const auth = await authorize("announcements.manage");
  if (!auth.ok) return auth;

  if (isSupabaseConfigured()) {
    const removed = await deleteRow("announcements", auth.ctx.masjidId, id);
    if (!removed.ok) return removed;
  } else {
    const state = getPhase3State();
    state.announcements = state.announcements.filter((a) => a.id !== id);
  }
  revalidatePath("/dashboard/communication");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function createMeetingAction(
  input: MeetingInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("committee.manage");
  if (!auth.ok) return auth;

  const parsed = meetingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid meeting." };
  }

  const { masjidId } = auth.ctx;
  const at = toTimestamp(parsed.data.date, parsed.data.time);
  if (!at) return { ok: false, error: "Enter the time like 06:30 PM." };
  const row = {
    masjid_id: masjidId,
    title: parsed.data.title,
    venue: parsed.data.venue,
    agenda: parsed.data.agenda || null,
    minutes: parsed.data.minutes || null,
    resolutions: parsed.data.resolutions || null,
  };
  let id = `mtg-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("committee_meetings", { ...row, scheduled_at: at });
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase3State().meetings.unshift({
      id,
      ...row,
      date: parsed.data.date,
      time: parsed.data.time,
      created_at: new Date().toISOString(),
    });
  }

  revalidatePath("/dashboard/committee");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function createTaskAction(
  input: TaskInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("committee.manage");
  if (!auth.ok) return auth;

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task." };
  }

  const { masjidId } = auth.ctx;
  const row = {
    masjid_id: masjidId,
    title: parsed.data.title,
    assigned_to_name: parsed.data.assigned_to_name,
    due_date: parsed.data.due_date || null,
    status: "pending" as const,
  };
  let id = `tsk-${Date.now()}`;
  if (isSupabaseConfigured()) {
    const saved = await insertRow("tasks", row);
    if (!saved.ok) return saved;
    id = saved.id;
  } else {
    getPhase3State().tasks.unshift({
      id,
      ...row,
      created_at: new Date().toISOString(),
    });
  }

  revalidatePath("/dashboard/committee");
  revalidatePath("/dashboard");
  return { ok: true, data: { id } };
}

export async function cycleTaskStatusAction(taskId: string): Promise<ActionResult> {
  const auth = await authorize("committee.manage");
  if (!auth.ok) return auth;

  const task = (await listTasks(auth.ctx.masjidId)).find((t) => t.id === taskId);
  if (!task) return { ok: false, error: "Task not found." };
  const status: typeof task.status =
    task.status === "pending"
      ? "in_progress"
      : task.status === "in_progress"
      ? "completed"
      : "pending";
  if (isSupabaseConfigured()) {
    const saved = await updateRow("tasks", auth.ctx.masjidId, taskId, { status });
    if (!saved.ok) return saved;
  } else {
    task.status = status;
  }
  revalidatePath("/dashboard/committee");
  revalidatePath("/dashboard");
  return { ok: true };
}
