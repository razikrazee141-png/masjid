"use client";

import Link from "next/link";
import {
  formatWait,
  splitTime,
  useNextPrayer,
  type PrayerDayTimes,
} from "@/components/prayer/use-next-prayer";
import { cn } from "@/lib/utils";

interface PrayerDayProps {
  times: PrayerDayTimes;
  /** Line under the countdown, e.g. the imam's name. */
  note?: string;
  action?: { href: string; label: string };
  compact?: boolean;
  timeZone?: string;
  className?: string;
}

export function PrayerDay({
  times,
  note,
  action,
  compact = false,
  timeZone,
  className,
}: PrayerDayProps) {
  const { prayers, clock, next, nextIndex, isTomorrow, wait } = useNextPrayer(
    times,
    timeZone
  );

  return (
    <section
      aria-label="Prayer times today"
      className={cn(
        "islamic-pattern-dark overflow-hidden rounded-2xl text-white shadow-[0_4px_14px_rgb(15_90_85/0.25)]",
        className
      )}
    >
      <div
        className={cn(
          "grid gap-6",
          compact ? "p-5" : "p-6 xl:grid-cols-[minmax(15rem,1fr)_2.2fr] xl:items-center xl:gap-10"
        )}
      >
        <div>
          <p className="text-sm text-brand-100">
            {isTomorrow ? "Next prayer, tomorrow" : "Next prayer"}
          </p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-4xl leading-tight">
              {next?.name ?? "\u00a0"}
            </span>
            <span className="text-lg tabular-nums text-gold-400">
              {wait !== null ? formatWait(wait) : ""}
            </span>
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-brand-100">
            {note && <span>{note}</span>}
            {action && (
              <Link
                href={action.href}
                className="text-gold-400 underline-offset-4 hover:underline"
              >
                {action.label}
              </Link>
            )}
          </p>
        </div>

        <ol className="grid grid-cols-5">
          {prayers.map((p, i) => {
            const [clockText, meridiem] = splitTime(p.time);
            const isNext = clock !== null && i === nextIndex;
            const isPast = clock !== null && !isTomorrow && i < nextIndex;
            return (
              <li
                key={p.name}
                aria-current={isNext ? "time" : undefined}
                className="relative pt-6 text-center"
              >
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute right-1/2 top-[7px] h-px w-full",
                      isPast || (isNext && !isTomorrow) ? "bg-gold-400" : "bg-white/25"
                    )}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute left-1/2 top-[7px] h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border",
                    isNext
                      ? "h-3.5 w-3.5 border-gold-400 bg-gold-400"
                      : isPast
                      ? "border-gold-400 bg-brand-900"
                      : "border-white/50 bg-brand-900"
                  )}
                />
                <span
                  className={cn(
                    "block text-sm",
                    isNext ? "font-semibold text-gold-400" : "text-brand-100"
                  )}
                >
                  {p.name}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block font-semibold tabular-nums",
                    compact ? "text-base" : "text-base sm:text-lg",
                    isPast && "text-white/70"
                  )}
                >
                  {clockText}{" "}
                  <span
                    className={cn(
                      "text-xs font-normal",
                      compact ? "block" : "block sm:inline"
                    )}
                  >
                    {meridiem}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
