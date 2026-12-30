"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
} from "@/app/actions/phase3";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { DemoAnnouncement } from "@/lib/demo/phase3-store";

interface AnnouncementsManagerProps {
  announcements: DemoAnnouncement[];
}

export function AnnouncementsManager({ announcements }: AnnouncementsManagerProps) {
  const router = useRouter();
  const [showForm, setShowForm] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    body: "",
    priority: "normal" as DemoAnnouncement["priority"],
    target_audience: "all_jamaat" as DemoAnnouncement["target_audience"],
    channels: ["app", "whatsapp"] as Array<"app" | "whatsapp" | "sms">,
  });

  function toggleChannel(ch: "app" | "whatsapp" | "sms") {
    setForm((prev) => {
      const exists = prev.channels.includes(ch);
      const next = exists ? prev.channels.filter((c) => c !== ch) : [...prev.channels, ch];
      return { ...prev, channels: next.length > 0 ? next : ["app"] };
    });
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await createAnnouncementAction(form);
    setLoading(false);
    if (saved(res)) {
      setForm({
        title: "",
        body: "",
        priority: "normal",
        target_audience: "all_jamaat",
        channels: ["app", "whatsapp"],
      });
      setShowForm(false);
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    saved(await deleteAnnouncementAction(id));
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          Publish circulars, prayer updates, and emergency alerts across App, WhatsApp, and SMS channels.
        </p>
        <Button variant="default" size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Announcement
        </Button>
      </div>

      {showForm && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Publish Announcement</CardTitle>
            <CardDescription>
              Shown in the app. WhatsApp and SMS delivery are not connected yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Title *</Label>
                  <Input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Priority</Label>
                  <select
                    className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    value={form.priority}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        priority: e.target.value as DemoAnnouncement["priority"],
                      })
                    }
                  >
                    <option value="normal">Normal</option>
                    <option value="important">Important</option>
                    <option value="emergency">Emergency Alert</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label>Message Body *</Label>
                <textarea
                  rows={3}
                  className="flex w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  required
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">Channels:</span>
                  {(["app", "whatsapp", "sms"] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer capitalize ${
                        form.channels.includes(ch)
                          ? "border-brand-900 bg-brand-900 text-white"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="default" disabled={loading}>
                    <Megaphone className="h-4 w-4" />
                    {loading ? "Publishing..." : "Publish"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {announcements.map((a) => (
          <Card key={a.id}>
            <CardContent className="p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        a.priority === "emergency"
                          ? "danger"
                          : a.priority === "important"
                          ? "warning"
                          : "neutral"
                      }
                      className="capitalize"
                    >
                      {a.priority}
                    </Badge>
                    {a.channels.map((ch) => (
                      <Badge key={ch} variant="gold" className="uppercase text-xs">
                        {ch}
                      </Badge>
                    ))}
                  </div>
                  <h3 className="text-base font-bold text-brand-900">{a.title}</h3>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => handleDelete(a.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{a.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
