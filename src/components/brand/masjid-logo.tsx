import { cn } from "@/lib/utils";

interface MasjidLogoProps {
  className?: string;
  showText?: boolean;
  tone?: "light" | "dark";
}

export function MasjidLogo({
  className,
  showText = true,
  tone = "dark",
}: MasjidLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <svg
        viewBox="0 0 40 40"
        className={cn(
          "h-10 w-10 shrink-0",
          tone === "light" ? "text-gold-400" : "text-brand-900"
        )}
        fill="currentColor"
        aria-hidden="true"
      >
        {/* Crescent finial */}
        <path d="M21.9 1.6a3.3 3.3 0 1 0 1.5 5 2.7 2.7 0 1 1-1.5-5Z" />
        <path d="M19.4 8h1.2v3h-1.2z" />
        {/* Dome over an arched doorway */}
        <path d="M20 10.5c5.2 3.2 9 6.4 9 10.9 0 1-.2 1.9-.6 2.6H11.6a6 6 0 0 1-.6-2.6c0-4.5 3.8-7.7 9-10.9Z" />
        <path
          fillRule="evenodd"
          d="M10 25.5h20V37H10V25.5ZM16.5 37h7v-4.6c0-2-1.6-3.3-3.5-4.7-1.9 1.4-3.5 2.7-3.5 4.7V37Z"
        />
        {/* Minarets */}
        <path d="M5.5 12.5 7.4 17v20H3.6V17l1.9-4.5ZM34.5 12.5l1.9 4.5v20h-3.8V17l1.9-4.5Z" />
      </svg>
      {showText && (
        <div className="flex flex-col">
          <span
            className={cn(
              "font-display text-lg leading-tight",
              tone === "light" ? "text-white" : "text-brand-900"
            )}
          >
            NextGen Masjid
          </span>
          <span
            className={cn(
              "text-xs leading-tight",
              tone === "light" ? "text-brand-100/80" : "text-slate-500"
            )}
          >
            Jamaat administration
          </span>
        </div>
      )}
    </div>
  );
}
