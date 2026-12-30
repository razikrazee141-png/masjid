import { today } from "@/lib/time";

export function formatMonth(label: string): string {
  const date = new Date(`${label}-01T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? label
    : date.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatDay(value: string): string {
  // A timestamp is shown as the day it was in India.
  const day = value.length > 10 ? today(new Date(value)) : value;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}
