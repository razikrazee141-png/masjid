"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Megaphone,
  MessageCircle,
  Send,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  recordBulkWhatsappReminderAction,
  recordWhatsappReminderAction,
} from "@/app/actions/phase4";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import {
  buildCustomWhatsappUrl,
  getEventMessageTemplate,
  getMonthlyDueTemplate,
  renderMessageTemplate,
  sanitizePhoneForWhatsapp,
} from "@/lib/whatsapp";
import { currentMonth } from "@/lib/time";

export interface BulkRecipient {
  id: string;
  contributionId?: string;
  name: string;
  householdCode: string;
  phone: string;
  status?: "paid" | "pending";
  amountInr?: number;
  monthLabel?: string;
}

export interface BulkEventOption {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  description?: string | null;
}

type AudienceMode = "all" | "pending" | "paid";
type MessagePreset = "monthly_due" | "event" | "custom";

interface BulkWhatsappButtonProps {
  label?: string;
  variant?: "gold" | "outline" | "default";
  size?: "sm" | "default";
  className?: string;
  masjidName: string;
  fundName?: string;
  monthLabel?: string;
  defaultAudience?: AudienceMode;
  defaultPreset?: MessagePreset;
  recipients: BulkRecipient[];
  events?: BulkEventOption[];
}

export function BulkWhatsappButton({
  label = "Bulk Message",
  variant = "outline",
  size = "sm",
  className,
  masjidName,
  fundName = "Monthly Fund",
  monthLabel = currentMonth(),
  defaultAudience = "all",
  defaultPreset = "event",
  recipients,
  events = [],
}: BulkWhatsappButtonProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [audience, setAudience] = React.useState<AudienceMode>(defaultAudience);
  const [preset, setPreset] = React.useState<MessagePreset>(defaultPreset);
  const [selectedEventId, setSelectedEventId] = React.useState<string>(events[0]?.id ?? "");
  const [message, setMessage] = React.useState<string>(() => {
    if (defaultPreset === "monthly_due") return getMonthlyDueTemplate();
    if (defaultPreset === "event") return getEventMessageTemplate(events[0]);
    return `Assalamu Alaikum {name},\n\nImportant update from *${masjidName}*:\n\n`;
  });
  const [sentIds, setSentIds] = React.useState<Record<string, boolean>>({});
  const [copiedMsg, setCopiedMsg] = React.useState(false);
  const [copiedPhones, setCopiedPhones] = React.useState(false);
  const [savingBulk, setSavingBulk] = React.useState(false);

  const pendingList = recipients.filter((r) => r.status === "pending");
  const paidList = recipients.filter((r) => r.status === "paid");

  const activeRecipients =
    audience === "pending"
      ? pendingList
      : audience === "paid"
      ? paidList
      : recipients;

  const validRecipients = activeRecipients.filter((r) => Boolean(r.phone?.trim()));
  const sentCount = validRecipients.filter((r) => sentIds[r.id]).length;
  const progressPct =
    validRecipients.length > 0
      ? Math.round((sentCount / validRecipients.length) * 100)
      : 0;

  function applyPreset(next: MessagePreset) {
    setPreset(next);
    setSentIds({});
    if (next === "monthly_due") {
      setAudience("pending");
      setMessage(getMonthlyDueTemplate());
    } else if (next === "event") {
      const ev = events.find((e) => e.id === selectedEventId) ?? events[0];
      setMessage(getEventMessageTemplate(ev));
    } else {
      setMessage(`Assalamu Alaikum {name},\n\nNotice from *${masjidName}*:\n\n`);
    }
  }

  function handleSelectEvent(evId: string) {
    setSelectedEventId(evId);
    const ev = events.find((e) => e.id === evId);
    setMessage(getEventMessageTemplate(ev));
  }

  function formatForRecipient(r: BulkRecipient) {
    return renderMessageTemplate(message, {
      name: r.name,
      household: r.householdCode,
      amount: r.amountInr,
      month: r.monthLabel ?? monthLabel,
      masjid: masjidName,
      fund: fundName,
    });
  }

  async function handleSendOne(r: BulkRecipient) {
    if (!r.phone) return;
    const text = formatForRecipient(r);
    const url = buildCustomWhatsappUrl(r.phone, text);
    window.open(url, "_blank", "noopener,noreferrer");
    setSentIds((prev) => ({ ...prev, [r.id]: true }));
    if (preset === "monthly_due" && r.contributionId) {
      saved(await recordWhatsappReminderAction(r.contributionId));
      router.refresh();
    }
  }

  async function handleMarkAllReminded() {
    const ids = validRecipients
      .map((r) => r.contributionId)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;
    setSavingBulk(true);
    saved(await recordBulkWhatsappReminderAction(ids));
    const nextSent: Record<string, boolean> = {};
    for (const r of validRecipients) nextSent[r.id] = true;
    setSentIds(nextSent);
    setSavingBulk(false);
    router.refresh();
  }

  async function handleCopyMessage() {
    const sampleText =
      preset === "monthly_due"
        ? `Assalamu Alaikum Members,\n\nThis is a gentle reminder from *${masjidName}* to clear your pending *${fundName}* contribution for *${monthLabel}*.\n\nJazakAllah Khair for your continued support.`
        : renderMessageTemplate(message, {
            name: "Members",
            household: "",
            month: monthLabel,
            masjid: masjidName,
            fund: fundName,
          });
    await navigator.clipboard.writeText(sampleText);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  }

  async function handleCopyPhones() {
    const phones = validRecipients
      .map((r) => `+${sanitizePhoneForWhatsapp(r.phone)}`)
      .join(", ");
    await navigator.clipboard.writeText(phones);
    setCopiedPhones(true);
    setTimeout(() => setCopiedPhones(false), 2000);
  }

  const previewRecipient = validRecipients[0] ?? activeRecipients[0];

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {label}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-gold-500/40 bg-white shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="islamic-pattern-dark px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-xs font-bold tracking-wider text-gold-400 uppercase">
                  Bulk WhatsApp Broadcast
                </p>
                <h2 className="text-base font-bold">{masjidName}</h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 overflow-y-auto">
              {/* Message Type & Audience */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-brand-900">
                    Message Type
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPreset("monthly_due")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                        preset === "monthly_due"
                          ? "bg-brand-900 text-white border-brand-900"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Monthly Due
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset("event")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                        preset === "event"
                          ? "bg-brand-900 text-white border-brand-900"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      Event Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset("custom")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                        preset === "custom"
                          ? "bg-brand-900 text-white border-brand-900"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Custom Notice
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-brand-900">
                    Recipients Audience
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAudience("all");
                        setSentIds({});
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                        audience === "all"
                          ? "bg-gold-500/15 text-brand-900 border-gold-500"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      All ({recipients.length})
                    </button>
                    {pendingList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAudience("pending");
                          setSentIds({});
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                          audience === "pending"
                            ? "bg-amber-50 text-amber-800 border-amber-400"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        Due Pending ({pendingList.length})
                      </button>
                    )}
                    {paidList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAudience("paid");
                          setSentIds({});
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                          audience === "paid"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-400"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        Paid ({paidList.length})
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Event Selector when Event preset active */}
              {preset === "event" && events.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs">Select Upcoming Event to Pre-fill</Label>
                  <select
                    className="flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    value={selectedEventId}
                    onChange={(e) => handleSelectEvent(e.target.value)}
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} — {ev.date} ({ev.time})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Message Composer + Live Preview */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Message Template
                    <span className="ml-2 font-normal text-slate-500">
                      (Vars: {"{name}"}, {"{household}"}, {"{amount}"}, {"{month}"})
                    </span>
                  </Label>
                  <textarea
                    rows={6}
                    className="flex w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Live Preview {previewRecipient ? `(${previewRecipient.name})` : ""}
                  </Label>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs whitespace-pre-wrap leading-relaxed text-slate-800 h-[132px] overflow-y-auto">
                    {previewRecipient ? formatForRecipient(previewRecipient) : message}
                  </div>
                </div>
              </div>

              {/* Group Broadcast Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-surface p-3">
                <div className="text-xs text-slate-600">
                  <strong className="text-brand-900">Quick Broadcast:</strong> Copy
                  message or phone numbers to paste into a WhatsApp Group / Broadcast List.
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={handleCopyMessage}>
                    {copiedMsg ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied Msg
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Message
                      </>
                    )}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleCopyPhones}>
                    {copiedPhones ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied Numbers
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy {validRecipients.length} Numbers
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Step-by-Step Personalized Queue */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-brand-900">
                    Personalized WhatsApp Queue — Sent {sentCount} / {validRecipients.length}
                  </p>
                  {preset === "monthly_due" && pendingList.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingBulk}
                      onClick={handleMarkAllReminded}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Mark All Reminded
                    </Button>
                  )}
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {activeRecipients.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-500">
                      No members in this audience.
                    </p>
                  ) : (
                    activeRecipients.map((r) => {
                      const isSent = Boolean(sentIds[r.id]);
                      return (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-brand-900 truncate">
                                {r.name}
                              </span>
                              <span className="font-mono text-xs text-slate-500">
                                {r.householdCode}
                              </span>
                              {r.status === "pending" && r.amountInr !== undefined && (
                                <Badge variant="warning" className="text-xs">
                                  ₹{r.amountInr.toLocaleString("en-IN")} due
                                </Badge>
                              )}
                            </div>
                            <p className="font-mono text-xs text-slate-500">
                              {r.phone || "No phone number"}
                            </p>
                          </div>

                          <div className="shrink-0">
                            {isSent ? (
                              <Badge variant="success" className="gap-1">
                                <Check className="h-3 w-3" />
                                Sent
                              </Badge>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="default"
                                disabled={!r.phone}
                                onClick={() => handleSendOne(r)}
                              >
                                <Send className="h-3 w-3" />
                                Send
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
