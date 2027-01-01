import { today } from "@/lib/time";

export const PAYMENT_METHODS = {
  upi: "UPI",
  cash: "Cash",
  bank_transfer: "Bank transfer",
  cheque: "Cheque",
  other: "Other",
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

/** How many days before the end a masjid counts as ending soon. */
export const ENDING_SOON_DAYS = 14;

export type SubscriptionState = "none" | "trial" | "paid" | "ending" | "ended";

const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromUtc = (time: number) => new Date(time).toISOString().slice(0, 10);

export function addDays(day: string, days: number): string {
  return fromUtc(toUtc(day) + days * 86_400_000);
}

/** The same date some months on, or that month's last day. */
function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
}

/** The last day after paying for some months. Time that is left is kept. */
export function paidUntil(currentEnd: string | null, months: number): string {
  const start = currentEnd && currentEnd >= today() ? addDays(currentEnd, 1) : today();
  return addDays(addMonths(start, months), -1);
}

/** Days from today to the last day; negative once it is over. */
export function daysLeft(end: string): number {
  return Math.round((toUtc(end) - toUtc(today())) / 86_400_000);
}

export function subscriptionState(
  subscription: { end: string; trial: boolean } | null
): SubscriptionState {
  if (!subscription) return "none";
  const left = daysLeft(subscription.end);
  if (left < 0) return "ended";
  if (left <= ENDING_SOON_DAYS) return "ending";
  return subscription.trial ? "trial" : "paid";
}

export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
