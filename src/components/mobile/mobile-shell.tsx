"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronLeft, Home, Phone, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/mobile/contact", label: "Contact", icon: Phone },
  { href: "/mobile/announcements", label: "Notices", icon: Bell },
  { href: "/mobile", label: "Home", icon: Home },
  { href: "/mobile/family", label: "Family", icon: Users },
  { href: "/mobile/profile", label: "Profile", icon: User },
] as const;

interface MobileShellProps {
  children: React.ReactNode;
  /** Page heading. The home screen passes `header` instead. */
  title?: string;
  header?: React.ReactNode;
}

export function MobileShell({ children, title, header }: MobileShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen justify-center bg-teal-100">
      <div className="relative flex min-h-screen w-full max-w-md flex-col bg-linear-to-b from-teal-100 via-teal-50 to-white bg-fixed">
        <header className="px-4 pt-5">
          {header ?? (
            <div className="flex items-center gap-2">
              <Link
                href="/mobile"
                aria-label="Back to home"
                className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-teal-800 hover:bg-white/60"
              >
                <ChevronLeft className="h-6 w-6" />
              </Link>
              <h1 className="text-xl font-bold text-slate-900">{title}</h1>
            </div>
          )}
        </header>

        <main className="flex-1 space-y-4 px-4 pb-32 pt-4">{children}</main>

        <nav
          aria-label="Main"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(15_90_85/0.12)]"
        >
          <ul className="grid grid-cols-5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active =
                t.href === "/mobile" ? pathname === "/mobile" : pathname.startsWith(t.href);
              const isHome = t.href === "/mobile";
              return (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-[4.25rem] flex-col items-center justify-end gap-1 pb-2.5 text-xs",
                      active ? "font-semibold text-teal-800" : "text-slate-600"
                    )}
                  >
                    {isHome ? (
                      <span className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-linear-to-b from-teal-600 to-teal-800 text-white shadow-[0_4px_10px_rgb(15_90_85/0.35)] ring-4 ring-white">
                        <Icon className="h-6 w-6" />
                      </span>
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                    <span>{t.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
