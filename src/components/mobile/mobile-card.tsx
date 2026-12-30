import { cn } from "@/lib/utils";

/** White rounded surface used across the Jamaat app. */
export function MobileCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgb(15_90_85/0.08)]",
        className
      )}
      {...props}
    />
  );
}

/** Round teal badge that carries an icon. */
export function IconDisc({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-teal-600 to-teal-800 text-white shadow-[0_3px_6px_rgb(15_90_85/0.25)] ring-2 ring-white",
        className
      )}
      {...props}
    />
  );
}
