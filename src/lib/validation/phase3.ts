import { z } from "zod";

export const prayerScheduleSchema = z.object({
  fajr_adhan: z.string().trim().min(3),
  fajr_iqamah: z.string().trim().min(3),
  dhuhr_adhan: z.string().trim().min(3),
  dhuhr_iqamah: z.string().trim().min(3),
  asr_adhan: z.string().trim().min(3),
  asr_iqamah: z.string().trim().min(3),
  maghrib_adhan: z.string().trim().min(3),
  maghrib_iqamah: z.string().trim().min(3),
  isha_adhan: z.string().trim().min(3),
  isha_iqamah: z.string().trim().min(3),
  jumuah_adhan: z.string().trim().min(3),
  jumuah_khutbah: z.string().trim().min(3),
  jumuah_salah: z.string().trim().min(3),
  imam_name: z.string().trim().min(2),
  muazzin_name: z.string().trim().min(2),
});

export const eventSchema = z.object({
  title: z.string().trim().min(2, "Event title is required.").max(140),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  category: z.enum(["religious", "education", "community", "ramadan", "eid", "youth", "other"]),
  speaker: z.string().trim().max(120).optional().or(z.literal("")),
  venue: z.string().trim().min(2, "Venue is required.").max(120),
  date: z.string().trim().min(6, "Date is required."),
  time: z.string().trim().min(3, "Time is required."),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Title is required.").max(140),
  body: z.string().trim().min(5, "Message body is required.").max(1000),
  priority: z.enum(["normal", "important", "emergency"]),
  target_audience: z.enum(["all_jamaat", "committee", "ward_1", "students", "women"]),
  channels: z.array(z.enum(["app", "whatsapp", "sms"])).min(1),
});

export const meetingSchema = z.object({
  title: z.string().trim().min(2, "Meeting title is required.").max(140),
  date: z.string().trim().min(6),
  time: z.string().trim().min(3),
  venue: z.string().trim().min(2),
  agenda: z.string().trim().max(500).optional().or(z.literal("")),
  minutes: z.string().trim().max(1000).optional().or(z.literal("")),
  resolutions: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(140),
  assigned_to_name: z.string().trim().min(2, "Assignee name is required.").max(120),
  due_date: z.string().trim().optional().or(z.literal("")),
});

export type PrayerScheduleInput = z.infer<typeof prayerScheduleSchema>;
export type EventInput = z.infer<typeof eventSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type MeetingInput = z.infer<typeof meetingSchema>;
export type TaskInput = z.infer<typeof taskSchema>;
