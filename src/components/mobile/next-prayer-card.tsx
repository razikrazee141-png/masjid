"use client";

import Link from "next/link";
import { Clock } from "lucide-react";
import { IconDisc, MobileCard } from "@/components/mobile/mobile-card";
import {
  formatWait,
  splitTime,
  useNextPrayer,
  type PrayerDayTimes,
} from "@/components/prayer/use-next-prayer";
import { cn } from "@/lib/utils";

interface NextPrayerCardProps {
  times: PrayerDayTimes;
  today: string;
  /** Where the card leads. Leave out for people who can't open a prayer page. */
  href?: string;
}

export function NextPrayerCard({ times, today, href }: NextPrayerCardProps) {
  const { prayers, clock, next, nextIndex, isTomorrow, wait } = useNextPrayer(times);

  const summary = (
    <>
      <span className="min-w-0">
        <span className="block text-xs text-slate-600">
          {isTomorrow ? "Next prayer, tomorrow" : `Next prayer, ${today}`}
        </span>
        <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-bold text-slate-900">{next?.name ?? "\u00a0"}</span>
          <span className="text-sm font-semibold text-teal-700">
            {wait !== null ? formatWait(wait) : ""}
          </span>
        </span>
      </span>
      <IconDisc>
        <Clock className="h-5 w-5" />
      </IconDisc>
    </>
  );

  return (
    <MobileCard>
      {href ? (
        <Link href={href} className="flex items-center justify-between gap-3">
          {summary}
        </Link>
      ) : (
        <div className="flex items-center justify-between gap-3">{summary}</div>
      )}
      <ol className="mt-3 grid grid-cols-5 gap-1 border-t border-slate-200 pt-3 text-center">
        {prayers.map((p, i) => {
          const isNext = clock !== null && i === nextIndex;
          const [time] = splitTime(p.time);
          return (
            <li
              key={p.name}
              aria-current={isNext ? "time" : undefined}
              className={cn("rounded-xl py-1.5", isNext && "bg-teal-700 text-white")}
            >
              <span className={cn("block text-xs", !isNext && "text-slate-600")}>{p.name}</span>
              <span className="block text-sm font-semibold tabular-nums">{time}</span>
            </li>
          );
        })}
      </ol>
    </MobileCard>
  );
}
