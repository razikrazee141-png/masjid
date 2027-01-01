"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bot,
  Briefcase,
  Building,
  CalendarDays,
  FileBarChart2,
  Gem,
  BookOpenCheck,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { QuickFind } from "@/components/layout/quick-find";
import { createClient } from "@/lib/supabase/client";
import { demoSignOutAction } from "@/app/actions/onboarding";
import { SaveErrorBar } from "@/components/layout/save-error";
import { canOpen } from "@/lib/auth/access";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
}

const NAV_GROUPS: Array<{ title: string | null; items: NavItem[] }> = [
  {
    title: null,
    items: [{ label: "Overview", href: "/dashboard", icon: LayoutDashboard, keywords: "dashboard home" }],
  },
  {
    title: "Community",
    items: [
      { label: "Households", href: "/dashboard/households", icon: Home, keywords: "family import csv" },
      { label: "Jamaat members", href: "/dashboard/jamaat", icon: Users, keywords: "digital id directory" },
      { label: "Committee", href: "/dashboard/committee", icon: UserCheck, keywords: "meetings tasks permissions roles" },
    ],
  },
  {
    title: "Masjid",
    items: [
      { label: "Prayer & events", href: "/dashboard/prayer", icon: CalendarDays, keywords: "salah jumuah timings activities" },
      { label: "Announcements", href: "/dashboard/communication", icon: MessageSquare, keywords: "communication whatsapp message" },
      { label: "Property & assets", href: "/dashboard/properties", icon: Building, keywords: "maintenance repair" },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Accounts", href: "/dashboard/finance", icon: Wallet, keywords: "finance monthly fund donations expenses salaries dues" },
      { label: "Reports", href: "/dashboard/reports", icon: FileBarChart2, keywords: "export csv charts" },
    ],
  },
  {
    title: "Services",
    items: [
      { label: "Education", href: "/dashboard/education", icon: GraduationCap, keywords: "scholarship student" },
      { label: "Madrasa results", href: "/dashboard/madrasa", icon: BookOpenCheck, keywords: "exam marks student madrasah" },
      { label: "Welfare", href: "/dashboard/welfare", icon: HeartHandshake, keywords: "charity assistance" },
      { label: "Marriage", href: "/dashboard/marriage", icon: Gem, keywords: "nikah" },
      { label: "Youth & employment", href: "/dashboard/youth", icon: Briefcase, keywords: "jobs" },
      { label: "Assistant", href: "/dashboard/assistant", icon: Bot, keywords: "ai hijri calendar" },
    ],
  },
];

/** The first two a person may open sit in the phone's bottom bar. */
const BAR_ITEMS: NavItem[] = [
  { label: "Families", href: "/dashboard/households", icon: Users },
  { label: "Accounts", href: "/dashboard/finance", icon: Wallet },
  { label: "Prayer", href: "/dashboard/prayer", icon: CalendarDays },
  { label: "Notices", href: "/dashboard/communication", icon: Bell },
  { label: "Education", href: "/dashboard/education", icon: GraduationCap },
  { label: "Results", href: "/dashboard/madrasa", icon: BookOpenCheck },
  { label: "Welfare", href: "/dashboard/welfare", icon: HeartHandshake },
  { label: "Reports", href: "/dashboard/reports", icon: FileBarChart2 },
];

interface AdminShellProps {
  children: React.ReactNode;
  masjidName: string;
  masjidCode?: string | null;
  userRoleLabel: string;
  userName: string;
  isPlatformAdmin?: boolean;
  permissions: string[];
  masjidOptions?: Array<{ id: string; name: string; code: string }>;
  supabaseConfigured: boolean;
}

export function AdminShell({
  children,
  masjidName,
  masjidCode,
  userRoleLabel,
  userName,
  isPlatformAdmin = false,
  permissions,
  masjidOptions = [],
  supabaseConfigured,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => canOpen(i.href, permissions)),
  })).filter((g) => g.items.length > 0);
  const findable = [
    ...groups.flatMap((g) => g.items),
    { label: "My profile", href: "/dashboard/profile", keywords: "account phone" },
  ];
  // Someone without a saved name is only a phone number; greet them by role instead.
  const displayName = userName.startsWith("+") ? userRoleLabel : userName;
  const barItems = [
    ...BAR_ITEMS.filter((i) => canOpen(i.href, permissions)).slice(0, 2),
    { label: "Home", href: "/dashboard", icon: Home },
    { label: "Profile", href: "/dashboard/profile", icon: UserRound },
  ];
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  async function handleSignOut() {
    if (!supabaseConfigured) {
      await demoSignOutAction();
      router.push("/login");
      router.refresh();
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="teal-wash flex min-h-screen">
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-white px-4 py-2 text-sm font-semibold text-brand-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-brand-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-64 shrink-0 flex-col bg-brand-900 text-brand-100 transition-transform lg:visible lg:sticky lg:top-0 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full"
        )}
      >
        <div className="flex h-[4.5rem] shrink-0 items-center justify-between px-5">
          <Link href="/" onClick={() => setSidebarOpen(false)}>
            <MasjidLogo tone="light" />
          </Link>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-3 overflow-y-auto px-3 py-2 [scrollbar-color:var(--color-brand-600)_transparent] [scrollbar-width:thin]">
          {groups.map((group) => (
            <div key={group.title ?? "top"}>
              {group.title && (
                <p className="px-3 pb-1 text-xs text-brand-100/65">{group.title}</p>
              )}
              <ul>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setSidebarOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-full px-3 py-[0.4375rem] text-sm transition-colors",
                          isActive
                            ? "bg-white font-semibold text-brand-900"
                            : "hover:bg-white/8 hover:text-white"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-brand-900" : "text-brand-100/70"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          {isPlatformAdmin && (
            <Link
              href="/platform"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-white/8 hover:text-white"
            >
              <ShieldCheck className="h-4 w-4 text-gold-400" />
              All masjids
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-white/8 hover:text-white"
          >
            <LogOut className="h-4 w-4 text-brand-100/70" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[4.75rem] items-center gap-3 bg-teal-100/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="-ml-1.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-teal-800 hover:bg-white/60"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-700">Assalamu Alaikum</p>
            <p className="truncate text-lg font-bold leading-tight text-slate-900">{displayName}</p>
          </div>
          <Link
            href="/dashboard/profile"
            aria-label="My profile"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-800 font-semibold text-white ring-3 ring-white"
          >
            {initials(displayName)}
          </Link>
        </header>

        <header className="sticky top-0 z-30 hidden h-[4.5rem] lg:flex items-center justify-between gap-4 bg-white px-4 shadow-[0_2px_10px_rgb(15_90_85/0.08)] sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <p className="truncate font-display text-lg leading-tight text-brand-900">
                {masjidName}
              </p>
              <p className="truncate text-xs text-slate-500">
                {masjidCode && <span className="tabular-nums">{masjidCode}</span>}
                {masjidOptions.length > 1 && ` · ${masjidOptions.length} masjids`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <QuickFind items={findable} />
            {canOpen("/dashboard/communication", permissions) && (
              <Link
                href="/dashboard/communication"
                className="flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-brand-900"
                aria-label="Announcements"
                title="Announcements"
              >
                <Bell className="h-5 w-5" />
              </Link>
            )}
            <Link
              href="/dashboard/profile"
              className="flex h-10 items-center rounded-md px-2 hover:bg-slate-100"
              title="My profile"
            >
              <UserRound className="h-5 w-5 text-slate-600 sm:hidden" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only sm:block sm:max-w-44">
                <span className="block truncate text-sm font-semibold text-slate-900">{userName}</span>
                <span className="block truncate text-xs text-slate-500">{userRoleLabel}</span>
              </span>
            </Link>
          </div>
        </header>

        <SaveErrorBar />
        <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 p-4 pb-32 sm:p-6 sm:pb-32 lg:p-8">
          {children}
        </main>

        <nav
          aria-label="Quick"
          className="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(15_90_85/0.12)] lg:hidden"
        >
          <ul className="mx-auto flex max-w-md">
            {barItems.map((item) => {
              const Icon = item.icon;
              const isHome = item.href === "/dashboard";
              const active = isHome ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href} className="flex-1">
                  <Link
                    href={item.href}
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
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex h-[4.25rem] w-full cursor-pointer flex-col items-center justify-end gap-1 pb-2.5 text-xs text-slate-600"
              >
                <Menu className="h-5 w-5" />
                <span>More</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
