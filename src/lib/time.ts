/** Dates are kept in the masjid's own day, not the server's. */
const ZONE = "Asia/Kolkata";
const OFFSET = "+05:30";

/** Today as YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Current month as YYYY-MM. */
export function currentMonth(now: Date = new Date()): string {
  return today(now).slice(0, 7);
}

/** "2027-01-02" and "06:30 PM" (or "18:30") to an ISO timestamp, or null if unreadable. */
export function toTimestamp(date: string, time: string): string | null {
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(time.trim());
  if (!match || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  let hour = Number(match[1]);
  const suffix = match[3]?.toLowerCase();
  if (suffix) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (suffix === "pm" ? 12 : 0);
  }
  if (hour > 23 || Number(match[2]) > 59) return null;
  const parsed = new Date(`${date}T${String(hour).padStart(2, "0")}:${match[2]}:00${OFFSET}`);
  return Number.isNaN(parsed.getTime()) || today(parsed) !== date ? null : parsed.toISOString();
}

export function fromTimestamp(value: string): { date: string; time: string } {
  const at = new Date(value);
  return {
    date: today(at),
    time: new Intl.DateTimeFormat("en-US", {
      timeZone: ZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(at),
  };
}
