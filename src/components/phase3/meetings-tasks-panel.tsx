"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ClipboardList, Plus } from "lucide-react";
import {
  createMeetingAction,
  createTaskAction,
  cycleTaskStatusAction,
} from "@/app/actions/phase3";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { DemoMeeting, DemoTask } from "@/lib/demo/phase3-store";

interface MeetingsTasksPanelProps {
  meetings: DemoMeeting[];
  tasks: DemoTask[];
}

export function MeetingsTasksPanel({ meetings, tasks }: MeetingsTasksPanelProps) {
  const router = useRouter();
  const [showMeeting, setShowMeeting] = React.useState(false);
  const [showTask, setShowTask] = React.useState(false);
  const [meetingForm, setMeetingForm] = React.useState({
    title: "",
    date: "2027-01-20",
    time: "08:30 PM",
    venue: "Masjid Office Room",
    agenda: "",
    minutes: "",
    resolutions: "",
  });
  const [taskForm, setTaskForm] = React.useState({
    title: "",
    assigned_to_name: "",
    due_date: "2027-01-25",
  });

  async function handleAddMeeting(e: React.FormEvent) {
    e.preventDefault();
    const res = await createMeetingAction(meetingForm);
    if (saved(res)) {
      setMeetingForm({
        title: "",
        date: "2027-01-20",
        time: "08:30 PM",
        venue: "Masjid Office Room",
        agenda: "",
        minutes: "",
        resolutions: "",
      });
      setShowMeeting(false);
      router.refresh();
    }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const res = await createTaskAction(taskForm);
    if (saved(res)) {
      setTaskForm({ title: "", assigned_to_name: "", due_date: "2027-01-25" });
      setShowTask(false);
      router.refresh();
    }
  }

  async function handleCycleTask(id: string) {
    saved(await cycleTaskStatusAction(id));
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2 pt-2">
      {/* Meetings & Resolutions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-5 w-5 text-gold-600" />
            Meetings &amp; Minutes ({meetings.length})
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowMeeting((v) => !v)}>
            <Plus className="h-4 w-4" />
            Log Meeting
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showMeeting && (
            <form onSubmit={handleAddMeeting} className="space-y-3 rounded-lg border border-slate-200 bg-surface p-3.5">
              <Input
                placeholder="Meeting title *"
                value={meetingForm.title}
                onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="date"
                  value={meetingForm.date}
                  onChange={(e) => setMeetingForm({ ...meetingForm, date: e.target.value })}
                  required
                />
                <Input
                  placeholder="Time"
                  value={meetingForm.time}
                  onChange={(e) => setMeetingForm({ ...meetingForm, time: e.target.value })}
                  required
                />
              </div>
              <Input
                placeholder="Agenda"
                value={meetingForm.agenda}
                onChange={(e) => setMeetingForm({ ...meetingForm, agenda: e.target.value })}
              />
              <Input
                placeholder="Resolutions approved"
                value={meetingForm.resolutions}
                onChange={(e) => setMeetingForm({ ...meetingForm, resolutions: e.target.value })}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowMeeting(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="default">
                  Save Meeting
                </Button>
              </div>
            </form>
          )}

          {meetings.map((m) => (
            <div key={m.id} className="rounded-lg border border-slate-200 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-semibold text-sm text-brand-900">{m.title}</h4>
                <Badge variant="brand" className="text-xs">
                  {m.date}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                {m.time} · {m.venue}
              </p>
              {m.agenda && <p className="text-xs text-slate-700">Agenda: {m.agenda}</p>}
              {m.resolutions && (
                <p className="text-xs font-medium text-emerald-800 bg-emerald-50 rounded px-2 py-1">
                  Resolution: {m.resolutions}
                </p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Committee Tasks */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-5 w-5 text-gold-600" />
            Task Tracker ({tasks.length})
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowTask((v) => !v)}>
            <Plus className="h-4 w-4" />
            Assign Task
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {showTask && (
            <form onSubmit={handleAddTask} className="space-y-3 rounded-lg border border-slate-200 bg-surface p-3.5">
              <div className="space-y-1">
                <Label className="text-xs">Task Title *</Label>
                <Input
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Assignee *"
                  value={taskForm.assigned_to_name}
                  onChange={(e) => setTaskForm({ ...taskForm, assigned_to_name: e.target.value })}
                  required
                />
                <Input
                  type="date"
                  value={taskForm.due_date}
                  onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowTask(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="default">
                  Add Task
                </Button>
              </div>
            </form>
          )}

          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleCycleTask(t.id)}
              className="w-full text-left rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
            >
              <div className="min-w-0">
                <p
                  className={`text-sm font-medium truncate ${
                    t.status === "completed"
                      ? "line-through text-slate-400"
                      : "text-brand-900"
                  }`}
                >
                  {t.title}
                </p>
                <p className="text-xs text-slate-500">
                  {t.assigned_to_name} {t.due_date ? `· Due ${t.due_date}` : ""}
                </p>
              </div>
              <Badge
                variant={
                  t.status === "completed"
                    ? "success"
                    : t.status === "in_progress"
                    ? "gold"
                    : "warning"
                }
                className="capitalize shrink-0"
              >
                {t.status === "completed" && <CheckCircle2 className="mr-1 h-3 w-3" />}
                {t.status.replace("_", " ")}
              </Badge>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
