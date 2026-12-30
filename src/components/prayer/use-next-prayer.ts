"use client";

import * as React from "react";

export interface PrayerDayTimes {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jumuah: string;
}

const DAY_MINUTES = 24 * 60;

/** "05:45 AM" or "17:45" to minutes after midnight; null when unreadable. */
function toMinutes(value: string): number | null {
  const match = /^\s*(\d{1,2}):(\d{2})\s*(am|pm)?\s*$/i.exec(value);
  if (!match) return null;
  let hours = Number(match[1]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem) hours = (hours % 12) + (meridiem === "pm" ? 12 : 0);
  return hours * 60 + Number(match[2]);
}

function readClock(timeZone: string): { minutes: number; isFriday: boolean } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    isFriday: get("weekday") === "Fri",
  };
}

/** "05:45 AM" to ["5:45", "AM"], so the pair can stack on narrow screens. */
export function splitTime(value: string): [string, string] {
  const [clock = "", meridiem = ""] = value.trim().split(/\s+/);
  return [clock.replace(/^0(?=\d)/, ""), meridiem];
}

export function formatWait(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return m === 0 ? "now" : `in ${m} min`;
  return m === 0 ? `in ${h} hr` : `in ${h} hr ${m} min`;
}

/** Today's five prayers and which comes next, kept current while the page is open. */
export function useNextPrayer(times: PrayerDayTimes, timeZone = "Asia/Kolkata") {
  // The clock is read after mount so server and browser markup agree.
  const [clock, setClock] = React.useState<ReturnType<typeof readClock> | null>(null);

  React.useEffect(() => {
    const tick = () => setClock(readClock(timeZone));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [timeZone]);

  const prayers = [
    { name: "Fajr", time: times.fajr },
    clock?.isFriday
      ? { name: "Jumu'ah", time: times.jumuah }
      : { name: "Dhuhr", time: times.dhuhr },
    { name: "Asr", time: times.asr },
    { name: "Maghrib", time: times.maghrib },
    { name: "Isha", time: times.isha },
  ].map((p) => ({ ...p, at: toMinutes(p.time) }));

  const upcoming = clock
    ? prayers.findIndex((p) => p.at !== null && p.at >= clock.minutes)
    : -1;
  const isTomorrow = clock !== null && upcoming === -1;
  const nextIndex = isTomorrow ? 0 : upcoming;
  const next = clock ? prayers[nextIndex] : null;
  const wait =
    clock && next && next.at !== null
      ? (next.at - clock.minutes + DAY_MINUTES) % DAY_MINUTES
      : null;

  return { prayers, clock, next, nextIndex, isTomorrow, wait };
}
