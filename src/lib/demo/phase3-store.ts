export interface DemoPrayerSchedule {
  masjid_id: string;
  fajr_adhan: string;
  fajr_iqamah: string;
  dhuhr_adhan: string;
  dhuhr_iqamah: string;
  asr_adhan: string;
  asr_iqamah: string;
  maghrib_adhan: string;
  maghrib_iqamah: string;
  isha_adhan: string;
  isha_iqamah: string;
  jumuah_adhan: string;
  jumuah_khutbah: string;
  jumuah_salah: string;
  imam_name: string;
  muazzin_name: string;
  updated_at: string;
}

export interface DemoEvent {
  id: string;
  masjid_id: string;
  title: string;
  description: string | null;
  category: "religious" | "education" | "community" | "ramadan" | "eid" | "youth" | "other";
  speaker: string | null;
  venue: string;
  date: string;
  time: string;
  created_at: string;
}

export interface DemoAnnouncement {
  id: string;
  masjid_id: string;
  title: string;
  body: string;
  priority: "normal" | "important" | "emergency";
  target_audience: "all_jamaat" | "committee" | "ward_1" | "students" | "women";
  channels: Array<"app" | "whatsapp" | "sms">;
  published_at: string;
}

export interface DemoMeeting {
  id: string;
  masjid_id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  agenda: string | null;
  minutes: string | null;
  resolutions: string | null;
  created_at: string;
}

export interface DemoTask {
  id: string;
  masjid_id: string;
  title: string;
  assigned_to_name: string;
  due_date: string | null;
  status: "pending" | "in_progress" | "completed";
  created_at: string;
}

interface Phase3DemoState {
  prayerSchedules: Record<string, DemoPrayerSchedule>;
  events: DemoEvent[];
  announcements: DemoAnnouncement[];
  meetings: DemoMeeting[];
  tasks: DemoTask[];
}

const g = globalThis as typeof globalThis & { __nextgenPhase3State?: Phase3DemoState };

export function getPhase3State(): Phase3DemoState {
  if (!g.__nextgenPhase3State) {
    const now = new Date().toISOString();
    g.__nextgenPhase3State = {
      prayerSchedules: {
        "demo-masjid-1": {
          masjid_id: "demo-masjid-1",
          fajr_adhan: "05:15 AM",
          fajr_iqamah: "05:45 AM",
          dhuhr_adhan: "12:35 PM",
          dhuhr_iqamah: "01:15 PM",
          asr_adhan: "04:15 PM",
          asr_iqamah: "04:40 PM",
          maghrib_adhan: "06:12 PM",
          maghrib_iqamah: "06:17 PM",
          isha_adhan: "07:45 PM",
          isha_iqamah: "08:15 PM",
          jumuah_adhan: "12:35 PM",
          jumuah_khutbah: "01:00 PM",
          jumuah_salah: "01:30 PM",
          imam_name: "Maulana Bilal Nadwi",
          muazzin_name: "Hafiz Salim Qasmi",
          updated_at: now,
        },
      },
      events: [
        {
          id: "evt-demo-1",
          masjid_id: "demo-masjid-1",
          title: "Weekly Tafseer & Seerah Circle",
          description: "Open community learning session after Maghrib prayer.",
          category: "religious",
          speaker: "Maulana Bilal Nadwi",
          venue: "Main Prayer Hall",
          date: "2027-01-02",
          time: "06:30 PM",
          created_at: now,
        },
        {
          id: "evt-demo-2",
          masjid_id: "demo-masjid-1",
          title: "Youth Career Guidance Workshop",
          description: "Resume building and scholarship awareness for PU & degree students.",
          category: "youth",
          speaker: "Prof. Kareemullah",
          venue: "Community Hall, 1st Floor",
          date: "2027-01-09",
          time: "10:00 AM",
          created_at: now,
        },
      ],
      announcements: [
        {
          id: "ann-demo-1",
          masjid_id: "demo-masjid-1",
          title: "Jumu'ah Khutbah Schedule Update",
          body: "First Jumu'ah bayan begins promptly at 1:00 PM followed by salah at 1:30 PM. Please arrive early and maintain quiet in the courtyard.",
          priority: "important",
          target_audience: "all_jamaat",
          channels: ["app", "whatsapp"],
          published_at: now,
        },
        {
          id: "ann-demo-2",
          masjid_id: "demo-masjid-1",
          title: "Annual Household Census & Digital ID Drive",
          body: "Ward coordinators will collect updated education and employment details this weekend for Digital Jamaat ID issuance.",
          priority: "normal",
          target_audience: "all_jamaat",
          channels: ["app", "sms"],
          published_at: now,
        },
      ],
      meetings: [
        {
          id: "mtg-demo-1",
          masjid_id: "demo-masjid-1",
          title: "Monthly Executive Committee Review",
          date: "2027-01-05",
          time: "08:45 PM",
          venue: "Masjid Office Room",
          agenda: "Review Digital ID rollout, maintenance bills, and Ramadan prep.",
          minutes: "Discussed household verification progress across Wards 1 and 2.",
          resolutions: "Approved printing of first batch of 100 Digital Jamaat ID cards.",
          created_at: now,
        },
      ],
      tasks: [
        {
          id: "tsk-demo-1",
          masjid_id: "demo-masjid-1",
          title: "Finalize Ramadan Iftar roster",
          assigned_to_name: "Rashid Hussain",
          due_date: "2027-01-15",
          status: "in_progress",
          created_at: now,
        },
        {
          id: "tsk-demo-2",
          masjid_id: "demo-masjid-1",
          title: "Verify Ward 2 household contact numbers",
          assigned_to_name: "Haji Yusuf Ahmed",
          due_date: "2027-01-12",
          status: "pending",
          created_at: now,
        },
        {
          id: "tsk-demo-3",
          masjid_id: "demo-masjid-1",
          title: "Publish Jumu'ah schedule circular",
          assigned_to_name: "Maulana Bilal Nadwi",
          due_date: "2026-12-30",
          status: "completed",
          created_at: now,
        },
      ],
    };
  }
  return g.__nextgenPhase3State;
}

export function getPrayerScheduleForMasjid(masjidId: string): DemoPrayerSchedule {
  const state = getPhase3State();
  return (
    state.prayerSchedules[masjidId] ?? {
      masjid_id: masjidId,
      fajr_adhan: "05:15 AM",
      fajr_iqamah: "05:45 AM",
      dhuhr_adhan: "12:35 PM",
      dhuhr_iqamah: "01:15 PM",
      asr_adhan: "04:15 PM",
      asr_iqamah: "04:40 PM",
      maghrib_adhan: "06:12 PM",
      maghrib_iqamah: "06:17 PM",
      isha_adhan: "07:45 PM",
      isha_iqamah: "08:15 PM",
      jumuah_adhan: "12:35 PM",
      jumuah_khutbah: "01:00 PM",
      jumuah_salah: "01:30 PM",
      imam_name: "Imam",
      muazzin_name: "Muazzin",
      updated_at: new Date().toISOString(),
    }
  );
}
