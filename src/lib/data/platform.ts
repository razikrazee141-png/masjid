import { getShellContext } from "@/lib/auth/shell-context";
import { callFunction, readAll } from "@/lib/data/db";
import { getDemoState } from "@/lib/demo/store";
import { addDays, subscriptionState, type PaymentMethod } from "@/lib/subscription";
import { createClient } from "@/lib/supabase/server";
import { currentMonth, today } from "@/lib/time";
import { isSupabaseConfigured } from "@/lib/utils";
import type { Database, MasjidStatus } from "@/types/database";

export type MasjidRow = Database["public"]["Tables"]["masjids"]["Row"];
export type PlanRow = Database["public"]["Tables"]["subscription_plans"]["Row"];

export interface Subscription {
  planId: string;
  /** Last day, YYYY-MM-DD in India. */
  end: string;
  trial: boolean;
}

export interface PlatformMasjid {
  masjid: MasjidRow;
  subscription: Subscription | null;
  planName: string | null;
  families: number;
  officeHolders: number;
  adminName: string | null;
  adminPhone: string | null;
  lastSignIn: string | null;
}

export interface PlatformPerson {
  user_id: string;
  full_name: string | null;
  phone: string;
  roles: string | null;
  last_sign_in_at: string | null;
  first_password: boolean;
  platform_admin: boolean;
  requested_at: string | null;
}

export interface SubscriptionPayment {
  id: string;
  masjid_id: string;
  plan_id: string;
  amount_inr: number;
  paid_on: string;
  method: PaymentMethod;
  reference: string | null;
  paid_until: string;
  cancelled_at: string | null;
  created_at: string;
}

/** The groups a masjid can be in. Each one is a status or a subscription state. */
export const SHOW = ["all", "pending", "suspended", "declined", "trial", "paid", "ending", "ended"] as const;
export type Show = (typeof SHOW)[number];
export const PAGE_SIZE = 25;

export interface PlatformTotals {
  counts: Record<Show, number>;
  receivedMonth: number;
  receivedYear: number;
}

/** Sample data only. `before` is what a cancelled payment goes back to. */
interface SampleStore {
  /** Made-up masjids, listed after the one the preview runs on. */
  others: Array<{ masjid: MasjidRow; families: number; officeHolders: number; adminName: string; lastSignIn: string | null }>;
  subscriptions: Record<string, Subscription | null>;
  payments: Array<SubscriptionPayment & { before: Subscription | null }>;
  requests: Record<string, string>;
}
const samples = globalThis as typeof globalThis & { __nextgenPlatform?: SampleStore };

export function getSamplePlatform(): SampleStore {
  samples.__nextgenPlatform ??= {
    others: makeSampleMasjids(),
    subscriptions: {},
    payments: [],
    requests: { "com-demo-3": new Date().toISOString() },
  };
  const store = samples.__nextgenPlatform;
  for (const m of getDemoState().masjids) {
    if (!(m.id in store.subscriptions)) {
      store.subscriptions[m.id] = { planId: "plan-free-trial", end: addDays(today(), m.id === "demo-masjid-1" ? 9 : 30), trial: true };
    }
  }
  store.others.forEach(({ masjid }, i) => {
    if (masjid.id in store.subscriptions) return;
    const trial = masjid.status === "pending" || i % 3 === 0;
    store.subscriptions[masjid.id] = {
      planId: trial ? "plan-free-trial" : "plan-community",
      end: addDays(today(), masjid.status === "pending" ? 30 : trial ? 29 - ((i * 7) % 36) : 360 - ((i * 37) % 385)),
      trial,
    };
  });
  return store;
}

export function setSampleMasjidStatus(masjidId: string, status: MasjidStatus): boolean {
  const store = getSamplePlatform();
  const entry = store.others.find((o) => o.masjid.id === masjidId);
  if (!entry) return false;
  // The free trial runs from the first approval.
  const subscription = store.subscriptions[masjidId];
  if (status === "active" && entry.masjid.status !== "suspended" && subscription?.trial) {
    store.subscriptions[masjidId] = { ...subscription, end: addDays(today(), 30) };
  }
  entry.masjid.status = status;
  return true;
}

/** Enough to see how the console copes with thousands. */
function makeSampleMasjids(): SampleStore["others"] {
  const names = ["Jamia Masjid", "Masjid-e-Noor", "Badriya Masjid", "Masjid-e-Huda", "Masjid-e-Taqwa", "Makkah Masjid", "Madina Masjid", "Masjid-e-Bilal"];
  const towns = [
    ["Udupi", "Udupi"], ["Sagar", "Shivamogga"], ["Bhatkal", "Uttara Kannada"], ["Puttur", "Dakshina Kannada"],
    ["Hassan", "Hassan"], ["Madikeri", "Kodagu"], ["Kadur", "Chikkamagaluru"], ["Mandya", "Mandya"],
  ];
  const people = ["Abdul Rahman", "Mohammed Ismail", "Syed Imran", "Ibrahim Khalil", "Yusuf Ali", "Abdul Kareem", "Hamza Sheikh"];
  const now = Date.now();
  return Array.from({ length: 2400 }, (_, i) => {
    const [town, district] = towns[i % towns.length];
    const name = `${names[(i * 3 + Math.floor(i / 8)) % names.length]} ${town}`;
    const code = `SMP-${town.slice(0, 3).toUpperCase()}-${1001 + i}`;
    const created = new Date(now - (i + 1) * 5 * 3_600_000).toISOString();
    return {
      masjid: {
        id: `sample-masjid-${i + 1}`,
        masjid_code: code,
        name,
        slug: code.toLowerCase(),
        registration_number: null,
        registration_details: null,
        logo_url: null,
        address: `${1 + (i % 90)} Main Road`,
        village_town: town,
        district,
        state: "Karnataka",
        pin_code: String(570001 + (i % 900)),
        country: "India",
        contact_number: `+9190000${String(i + 1).padStart(5, "0")}`,
        email: null,
        default_language: "en",
        status: i < 12 ? "pending" : i % 57 === 20 ? "suspended" : "active",
        created_by: null,
        approved_by: null,
        approved_at: null,
        created_at: created,
        updated_at: created,
      },
      families: i < 12 ? 0 : (i * 31) % 420,
      officeHolders: i < 12 ? 1 : 1 + (i % 9),
      adminName: people[i % people.length],
      lastSignIn: i < 12 ? null : new Date(now - ((i * 13) % 700) * 3_600_000).toISOString(),
    };
  });
}

/** Every page and action of the platform console starts here. */
export async function isPlatformAdmin(): Promise<boolean> {
  const ctx = await getShellContext();
  return ctx.signedIn && ctx.isPlatformAdmin;
}

async function read<T>(name: string, args: Record<string, unknown>): Promise<T[]> {
  const result = await callFunction<T[]>(name, args);
  if (!result.ok) throw new Error(`Could not load the platform console: ${result.error}`);
  return result.data;
}

export async function listPlans(): Promise<PlanRow[]> {
  if (!isSupabaseConfigured()) return getDemoState().plans;
  const supabase = await createClient();
  return readAll<PlanRow>("plans", (from, to) =>
    supabase.from("subscription_plans").select("*").order("monthly_price_inr").order("id").range(from, to)
  );
}

function sampleMasjids(): PlatformMasjid[] {
  const state = getDemoState();
  const store = getSamplePlatform();
  const withSubscription = (entry: Omit<PlatformMasjid, "subscription" | "planName">): PlatformMasjid => {
    const subscription = store.subscriptions[entry.masjid.id] ?? null;
    return {
      ...entry,
      subscription,
      planName: state.plans.find((p) => p.id === subscription?.planId)?.name ?? null,
    };
  };
  return [
    ...state.masjids.map((masjid) =>
      withSubscription({
        masjid,
        families: state.households.filter((h) => h.masjid_id === masjid.id).length,
        officeHolders: state.committee.filter((c) => c.masjid_id === masjid.id && c.is_active).length,
        adminName: "Preview Admin",
        adminPhone: masjid.contact_number,
        lastSignIn: new Date().toISOString(),
      })
    ),
    ...store.others.map((o) => withSubscription({ ...o, adminPhone: o.masjid.contact_number })),
  ];
}

/** Matches private.platform_masjids() in the database. A request is not a registered masjid. */
function isShown(m: PlatformMasjid, show: Show): boolean {
  const registered = m.masjid.status === "active" || m.masjid.status === "suspended";
  const state = subscriptionState(m.subscription);
  switch (show) {
    case "all":
      return registered;
    case "pending":
    case "suspended":
      return m.masjid.status === show;
    case "declined":
      return m.masjid.status === "archived";
    case "ended":
      return registered && (state === "ended" || state === "none");
    default:
      return registered && state === show;
  }
}

interface MasjidQuery {
  id?: string;
  search?: string;
  show?: Show;
  /** From 1. */
  page?: number;
}

/** One page of masjids. The database searches and counts, so thousands stay quick. */
export async function findMasjids({
  id,
  search = "",
  show = "all",
  page = 1,
}: MasjidQuery): Promise<{ masjids: PlatformMasjid[]; total: number }> {
  const offset = (page - 1) * PAGE_SIZE;

  if (!isSupabaseConfigured()) {
    const words = search.trim().toLowerCase();
    const digits = search.replace(/\D/g, "");
    const found = sampleMasjids().filter(
      (m) =>
        (!id || m.masjid.id === id) &&
        (isShown(m, show) || (show === "all" && Boolean(id || words))) &&
        ([m.masjid.name, m.masjid.masjid_code, m.masjid.village_town, m.masjid.district, m.masjid.pin_code, m.adminName]
          .join(" ")
          .toLowerCase()
          .includes(words) ||
          (digits.length >= 4 && (m.adminPhone ?? "").includes(digits)))
    );
    if (show === "ending" || show === "ended") {
      found.sort((a, b) => (a.subscription?.end ?? "9").localeCompare(b.subscription?.end ?? "9"));
    }
    return { masjids: found.slice(offset, offset + PAGE_SIZE), total: found.length };
  }

  type Row = {
    masjid: MasjidRow;
    plan_id: string | null;
    plan_name: string | null;
    ends_on: string | null;
    trial: boolean | null;
    families: number;
    office_holders: number;
    admin_name: string | null;
    admin_phone: string | null;
    last_sign_in_at: string | null;
    total: number;
  };
  const rows = await read<Row>("platform_masjids", {
    p_id: id ?? null,
    p_search: search,
    p_show: show,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  });
  return {
    total: rows[0]?.total ?? 0,
    masjids: rows.map((r) => ({
      masjid: r.masjid,
      subscription:
        r.plan_id && r.ends_on ? { planId: r.plan_id, end: r.ends_on, trial: r.trial === true } : null,
      planName: r.plan_name,
      families: r.families,
      officeHolders: r.office_holders,
      adminName: r.admin_name,
      adminPhone: r.admin_phone,
      lastSignIn: r.last_sign_in_at,
    })),
  };
}

export async function getPlatformMasjid(id: string): Promise<PlatformMasjid | null> {
  const valid = !isSupabaseConfigured() || /^[0-9a-f-]{36}$/i.test(id);
  return valid ? ((await findMasjids({ id })).masjids[0] ?? null) : null;
}

export async function getPlatformTotals(): Promise<PlatformTotals> {
  if (!isSupabaseConfigured()) {
    const masjids = sampleMasjids();
    const received = (period: string) =>
      getSamplePlatform()
        .payments.filter((p) => !p.cancelled_at && p.paid_on.startsWith(period))
        .reduce((sum, p) => sum + p.amount_inr, 0);
    return {
      counts: Object.fromEntries(
        SHOW.map((show) => [show, masjids.filter((m) => isShown(m, show)).length])
      ) as Record<Show, number>,
      receivedMonth: received(currentMonth()),
      receivedYear: received(currentMonth().slice(0, 4)),
    };
  }
  type Row = Record<Exclude<Show, "all"> | "registered" | "received_month" | "received_year", number>;
  const [row] = await read<Row>("platform_totals", {});
  if (!row) throw new Error("Could not load the platform console.");
  const { registered, received_month, received_year, ...rest } = row;
  return {
    counts: { all: registered, ...rest },
    receivedMonth: Number(received_month),
    receivedYear: Number(received_year),
  };
}

/** Newest first, cancelled ones included. */
export async function listPayments(masjidId: string): Promise<SubscriptionPayment[]> {
  if (!isSupabaseConfigured()) {
    return getSamplePlatform().payments.filter((p) => p.masjid_id === masjidId);
  }
  const supabase = await createClient();
  const rows = await readAll<SubscriptionPayment>("payments", (from, to) =>
    supabase
      .from("subscription_payments")
      .select(
        "id, masjid_id, plan_id, amount_inr, paid_on, method, reference, paid_until, cancelled_at, created_at"
      )
      .eq("masjid_id", masjidId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
  return rows.map((r) => ({ ...r, amount_inr: Number(r.amount_inr) }));
}

function samplePeople(masjidId?: string): PlatformPerson[] {
  const { requests, others } = getSamplePlatform();
  const other = others.find((o) => o.masjid.id === masjidId);
  if (other) {
    return [
      {
        user_id: other.masjid.id,
        full_name: other.adminName,
        phone: other.masjid.contact_number,
        roles: "Masjid Super Admin",
        last_sign_in_at: other.lastSignIn,
        first_password: false,
        platform_admin: false,
        requested_at: null,
      },
    ];
  }
  return getDemoState()
    .committee.filter((c) => c.is_active && (!masjidId || c.masjid_id === masjidId))
    .map((c) => ({
      user_id: c.id,
      full_name: c.full_name,
      phone: c.phone,
      roles: c.designation,
      last_sign_in_at: null,
      first_password: false,
      platform_admin: false,
      requested_at: requests[c.id] ?? null,
    }));
}

/** Office holders of one masjid who have a login. */
export async function listOfficeLogins(masjidId: string): Promise<PlatformPerson[]> {
  if (!isSupabaseConfigured()) return samplePeople(masjidId);
  return read<PlatformPerson>("platform_people", { p_masjid_id: masjidId, p_phone: null });
}

/** People who pressed "Forgot password?" and have not signed in since. */
export async function listPasswordRequests(): Promise<PlatformPerson[]> {
  if (!isSupabaseConfigured()) return samplePeople().filter((p) => p.requested_at);
  return read<PlatformPerson>("platform_people", { p_masjid_id: null, p_phone: null });
}

/** The login with exactly this number, if there is one. */
export async function findLogin(phone: string): Promise<PlatformPerson | null> {
  const found = isSupabaseConfigured()
    ? await read<PlatformPerson>("platform_people", { p_masjid_id: null, p_phone: phone })
    : samplePeople().filter((p) => p.phone === phone);
  return found[0] ?? null;
}

/** For the masjid's own admin: their plan and when it ends. */
export async function getOwnSubscription(
  masjidId: string
): Promise<(Subscription & { planName: string }) | null> {
  const plans = await listPlans();
  const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? "Plan";
  if (!isSupabaseConfigured()) {
    const own = getSamplePlatform().subscriptions[masjidId];
    return own ? { ...own, planName: planName(own.planId) } : null;
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscriptions")
    .select("plan_id, status, current_period_end")
    .eq("masjid_id", masjidId)
    .maybeSingle();
  return data
    ? {
        planId: data.plan_id,
        planName: planName(data.plan_id),
        end: today(new Date(data.current_period_end)),
        trial: data.status === "trialing",
      }
    : null;
}
