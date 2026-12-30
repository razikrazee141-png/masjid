"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, MapPin, Plus, Save, Trash2, User } from "lucide-react";
import {
  createEventAction,
  deleteEventAction,
  updatePrayerScheduleAction,
} from "@/app/actions/phase3";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { DemoEvent, DemoPrayerSchedule } from "@/lib/demo/phase3-store";

interface PrayerEventsManagerProps {
  initialSchedule: DemoPrayerSchedule;
  events: DemoEvent[];
}

export function PrayerEventsManager({
  initialSchedule,
  events,
}: PrayerEventsManagerProps) {
  const router = useRouter();
  const [schedule, setSchedule] = React.useState(initialSchedule);
  const [saving, setSaving] = React.useState(false);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);
  const [showEventForm, setShowEventForm] = React.useState(false);
  const [eventForm, setEventForm] = React.useState({
    title: "",
    description: "",
    category: "religious" as DemoEvent["category"],
    speaker: "",
    venue: "Main Prayer Hall",
    date: "2027-01-16",
    time: "06:30 PM",
  });

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    setSaving(true);
    const res = await updatePrayerScheduleAction({
      fajr_adhan: schedule.fajr_adhan,
      fajr_iqamah: schedule.fajr_iqamah,
      dhuhr_adhan: schedule.dhuhr_adhan,
      dhuhr_iqamah: schedule.dhuhr_iqamah,
      asr_adhan: schedule.asr_adhan,
      asr_iqamah: schedule.asr_iqamah,
      maghrib_adhan: schedule.maghrib_adhan,
      maghrib_iqamah: schedule.maghrib_iqamah,
      isha_adhan: schedule.isha_adhan,
      isha_iqamah: schedule.isha_iqamah,
      jumuah_adhan: schedule.jumuah_adhan,
      jumuah_khutbah: schedule.jumuah_khutbah,
      jumuah_salah: schedule.jumuah_salah,
      imam_name: schedule.imam_name,
      muazzin_name: schedule.muazzin_name,
    });
    setSaving(false);
    if (saved(res)) {
      setSavedMsg("Prayer schedule updated successfully.");
      router.refresh();
    }
  }

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createEventAction(eventForm);
    setSaving(false);
    if (saved(res)) {
      setEventForm({
        title: "",
        description: "",
        category: "religious",
        speaker: "",
        venue: "Main Prayer Hall",
        date: "2027-01-16",
        time: "06:30 PM",
      });
      setShowEventForm(false);
      router.refresh();
    }
  }

  async function handleDeleteEvent(id: string) {
    saved(await deleteEventAction(id));
    router.refresh();
  }

  const prayerRows = [
    { key: "fajr", label: "Fajr" },
    { key: "dhuhr", label: "Dhuhr" },
    { key: "asr", label: "Asr" },
    { key: "maghrib", label: "Maghrib" },
    { key: "isha", label: "Isha" },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Daily Prayer Timings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-gold-600" />
                Daily Prayer Timings &amp; Jumu&apos;ah Schedule
              </CardTitle>
              <CardDescription>
                Changes update the Dashboard and connected Jamaat mobile app view.
              </CardDescription>
            </div>
            {savedMsg && <Badge variant="success">{savedMsg}</Badge>}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSchedule} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {prayerRows.map((p) => {
                const adhanKey = `${p.key}_adhan` as keyof DemoPrayerSchedule;
                const iqamahKey = `${p.key}_iqamah` as keyof DemoPrayerSchedule;
                return (
                  <div
                    key={p.key}
                    className="rounded-xl border border-slate-200 bg-surface p-3 space-y-2"
                  >
                    <p className="text-sm font-bold text-brand-900">{p.label}</p>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Adhan</Label>
                      <Input
                        value={String(schedule[adhanKey])}
                        onChange={(e) =>
                          setSchedule({ ...schedule, [adhanKey]: e.target.value })
                        }
                        className="h-8 text-xs font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Iqamah</Label>
                      <Input
                        value={String(schedule[iqamahKey])}
                        onChange={(e) =>
                          setSchedule({ ...schedule, [iqamahKey]: e.target.value })
                        }
                        className="h-8 text-xs font-semibold text-brand-900"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <Label>Jumu&apos;ah Adhan</Label>
                <Input
                  value={schedule.jumuah_adhan}
                  onChange={(e) => setSchedule({ ...schedule, jumuah_adhan: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Khutbah</Label>
                <Input
                  value={schedule.jumuah_khutbah}
                  onChange={(e) => setSchedule({ ...schedule, jumuah_khutbah: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Jumu&apos;ah Salah</Label>
                <Input
                  value={schedule.jumuah_salah}
                  onChange={(e) => setSchedule({ ...schedule, jumuah_salah: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Imam</Label>
                <Input
                  value={schedule.imam_name}
                  onChange={(e) => setSchedule({ ...schedule, imam_name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Muazzin</Label>
                <Input
                  value={schedule.muazzin_name}
                  onChange={(e) => setSchedule({ ...schedule, muazzin_name: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="default" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Prayer Schedule"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Events Calendar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-900 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-gold-600" />
            Upcoming Events &amp; Religious Programs ({events.length})
          </h2>
          <Button variant="default" size="sm" onClick={() => setShowEventForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            Add Event
          </Button>
        </div>

        {showEventForm && (
          <Card className="border-brand-700/20">
            <CardContent className="p-5">
              <form onSubmit={handleAddEvent} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Event Title *</Label>
                  <Input
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <select
                    className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    value={eventForm.category}
                    onChange={(e) =>
                      setEventForm({
                        ...eventForm,
                        category: e.target.value as DemoEvent["category"],
                      })
                    }
                  >
                    <option value="religious">Religious</option>
                    <option value="education">Education</option>
                    <option value="community">Community</option>
                    <option value="ramadan">Ramadan</option>
                    <option value="eid">Eid</option>
                    <option value="youth">Youth</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Date *</Label>
                  <Input
                    type="date"
                    value={eventForm.date}
                    onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Time *</Label>
                  <Input
                    value={eventForm.time}
                    onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Speaker / Imam</Label>
                  <Input
                    value={eventForm.speaker}
                    onChange={(e) => setEventForm({ ...eventForm, speaker: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Venue *</Label>
                  <Input
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Description</Label>
                  <Input
                    value={eventForm.description}
                    onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  />
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                  <Button type="button" variant="outline" onClick={() => setShowEventForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="default" disabled={saving}>
                    Publish Event
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {events.map((evt) => (
            <Card key={evt.id}>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="gold" className="capitalize mb-1.5">
                      {evt.category}
                    </Badge>
                    <h3 className="font-semibold text-brand-900">{evt.title}</h3>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => handleDeleteEvent(evt.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {evt.description && <p className="text-xs text-slate-600">{evt.description}</p>}
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-gold-600" />
                    {evt.date} · {evt.time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-gold-600" />
                    {evt.venue}
                  </span>
                  {evt.speaker && (
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-gold-600" />
                      {evt.speaker}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
