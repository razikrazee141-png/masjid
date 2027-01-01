import { cookies } from "next/headers";
import { isTermOver, type ClosedReason } from "@/lib/auth/access";
import type { Database, LanguageCode, MasjidStatus } from "@/types/database";

type MasjidRow = Database["public"]["Tables"]["masjids"]["Row"];
type PlanRow = Database["public"]["Tables"]["subscription_plans"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export type HouseholdStatus = "active" | "inactive" | "transferred" | "pending";
export type EmploymentStatus =
  | "employed"
  | "self_employed"
  | "unemployed"
  | "student"
  | "retired"
  | "homemaker"
  | "other";

export interface DemoHousehold {
  id: string;
  masjid_id: string;
  household_code: string;
  head_of_family: string;
  phone: string;
  address: string;
  ward_area: string;
  occupation: string | null;
  education_summary: string | null;
  employment_summary: string | null;
  status: HouseholdStatus;
  created_at: string;
}

export interface DemoHouseholdMember {
  id: string;
  masjid_id: string;
  household_id: string;
  member_code: string;
  full_name: string;
  relationship: string;
  gender: "male" | "female" | "other";
  date_of_birth: string | null;
  phone: string | null;
  education_level: string | null;
  school_or_college: string | null;
  is_student: boolean;
  occupation: string | null;
  employment_status: EmploymentStatus;
  is_head: boolean;
  created_at: string;
}

export interface DemoCommitteeMember {
  id: string;
  masjid_id: string;
  full_name: string;
  phone: string;
  designation: string;
  role_code: string;
  responsibilities: string | null;
  term_start: string | null;
  term_end: string | null;
  is_active: boolean;
  permissions: string[];
  created_at: string;
}

export interface DemoDigitalId {
  id: string;
  masjid_id: string;
  household_id: string;
  member_id: string;
  card_number: string;
  status: "active" | "revoked" | "expired";
  issued_at: string;
}

export interface DemoInvitation {
  id: string;
  masjid_id: string;
  full_name: string;
  phone: string;
  role_code: string;
  designation: string;
  responsibilities: string | null;
  status: "pending";
  created_at: string;
}

export interface DemoSession {
  userId: string;
  phone: string;
}

export const ALL_PERMISSIONS = [
  { code: "records.view", label: "View Records", category: "Core" },
  { code: "records.create", label: "Add Records", category: "Core" },
  { code: "records.edit", label: "Edit Records", category: "Core" },
  { code: "records.delete", label: "Delete Records", category: "Core" },
  { code: "requests.approve", label: "Approve Requests", category: "Workflow" },
  { code: "reports.generate", label: "Generate Reports", category: "Reports" },
  { code: "finance.access", label: "Access Finance", category: "Finance" },
  { code: "users.manage", label: "Manage Users", category: "Admin" },
  { code: "announcements.manage", label: "Manage Announcements", category: "Comm" },
  { code: "committee.manage", label: "Manage Committee", category: "Committee" },
  { code: "households.manage", label: "Manage Households", category: "Jamaat" },
  { code: "education.manage", label: "Manage Education", category: "Education" },
  { code: "welfare.view_sensitive", label: "Sensitive Welfare", category: "Welfare" },
  { code: "prayer.manage", label: "Manage Prayer", category: "Activities" },
  { code: "madrasa.view", label: "See Madrasa Results", category: "Education" },
  { code: "masjid.settings", label: "Masjid Settings", category: "Admin" },
] as const;

export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  masjid_super_admin: ALL_PERMISSIONS.map((p) => p.code),
  president: [
    "records.view",
    "records.create",
    "records.edit",
    "requests.approve",
    "reports.generate",
    "finance.access",
    "users.manage",
    "announcements.manage",
    "committee.manage",
    "households.manage",
    "education.manage",
    "madrasa.view",
    "welfare.view_sensitive",
    "prayer.manage",
    "masjid.settings",
  ],
  secretary: [
    "records.view",
    "records.create",
    "records.edit",
    "reports.generate",
    "announcements.manage",
    "committee.manage",
    "households.manage",
    "prayer.manage",
  ],
  treasurer: ["records.view", "records.create", "records.edit", "reports.generate", "finance.access"],
  imam: ["records.view", "announcements.manage", "prayer.manage", "madrasa.view"],
  sadar_muallim: ["records.view", "madrasa.view"],
  education_coordinator: ["records.view", "records.create", "records.edit", "reports.generate", "education.manage", "madrasa.view"],
  welfare_coordinator: ["records.view", "records.create", "records.edit", "reports.generate", "welfare.view_sensitive", "requests.approve"],
  committee_member: ["records.view"],
};

interface DemoState {
  masjids: MasjidRow[];
  profiles: Record<string, ProfileRow>;
  invitations: DemoInvitation[];
  plans: PlanRow[];
  households: DemoHousehold[];
  members: DemoHouseholdMember[];
  committee: DemoCommitteeMember[];
  digitalIds: DemoDigitalId[];
}

const DEMO_COOKIE = "nextgen_demo_session";

const DEFAULT_PLANS: PlanRow[] = [
  {
    id: "plan-free-trial",
    code: "free_trial",
    name: "30-Day Free Trial",
    description: "Full access to core Masjid management features for 30 days.",
    monthly_price_inr: 0,
    annual_price_inr: 0,
    max_households: 200,
    max_committee_members: 15,
    features: { mobile_app: true, digital_id: true, reports: true },
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "plan-community",
    code: "community",
    name: "Community Plan",
    description: "Designed for growing Masjids and Jamaats with full finance and welfare modules.",
    monthly_price_inr: 999,
    annual_price_inr: 9990,
    max_households: 1000,
    max_committee_members: 40,
    features: { mobile_app: true, digital_id: true, reports: true, whatsapp: true },
    is_active: true,
    created_at: new Date().toISOString(),
  },
];

const globalForDemo = globalThis as typeof globalThis & {
  __nextgenDemoState?: DemoState;
};

export function getDemoState(): DemoState {
  if (
    !globalForDemo.__nextgenDemoState ||
    !Array.isArray(globalForDemo.__nextgenDemoState.households) ||
    !Array.isArray(globalForDemo.__nextgenDemoState.members) ||
    !Array.isArray(globalForDemo.__nextgenDemoState.committee) ||
    !Array.isArray(globalForDemo.__nextgenDemoState.digitalIds)
  ) {
    const now = new Date().toISOString();
    globalForDemo.__nextgenDemoState = {
      masjids: [
        {
          id: "demo-masjid-1",
          masjid_code: "JUM-THI-1001",
          name: "Jumma Masjid Thirthahalli",
          slug: "jumma-masjid-thirthahalli",
          registration_number: "KA-SHV-2024-001",
          registration_details: "Local preview tenant",
          logo_url: null,
          address: "Main Road, Near Bus Stand",
          village_town: "Thirthahalli",
          district: "Shivamogga",
          state: "Karnataka",
          pin_code: "577432",
          country: "India",
          contact_number: "+919876543210",
          email: "office@jummamasjid-demo.org",
          default_language: "en",
          status: "active",
          created_by: "demo-user-seed",
          approved_by: "demo-platform-admin",
          approved_at: now,
          created_at: now,
          updated_at: now,
        },
      ],
      profiles: {},
      invitations: [],
      plans: DEFAULT_PLANS,
      households: [
        {
          id: "hh-demo-1",
          masjid_id: "demo-masjid-1",
          household_code: "HH-1001",
          head_of_family: "Abdul Rahman Sheikh",
          phone: "+919845011223",
          address: "14, Azad Nagar, 2nd Cross",
          ward_area: "Ward 1 - Azad Nagar",
          occupation: "Merchant",
          education_summary: "Graduate family",
          employment_summary: "2 Employed, 1 Student",
          status: "active",
          created_at: now,
        },
        {
          id: "hh-demo-2",
          masjid_id: "demo-masjid-1",
          household_code: "HH-1002",
          head_of_family: "Mohammed Ismail",
          phone: "+919845022334",
          address: "88, River View Layout",
          ward_area: "Ward 2 - Tunga Bank",
          occupation: "Civil Engineer",
          education_summary: "Engineering & School",
          employment_summary: "1 Employed, 2 Students",
          status: "active",
          created_at: now,
        },
        {
          id: "hh-demo-3",
          masjid_id: "demo-masjid-1",
          household_code: "HH-1003",
          head_of_family: "Fathima Beevi",
          phone: "+919845033445",
          address: "23, Masjid Road",
          ward_area: "Ward 1 - Azad Nagar",
          occupation: "Tailoring",
          education_summary: "PU & SSLC",
          employment_summary: "1 Self-Employed, 1 Job Seeker",
          status: "active",
          created_at: now,
        },
      ],
      members: [
        {
          id: "mem-demo-1",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-1",
          member_code: "JM-1001-01",
          full_name: "Abdul Rahman Sheikh",
          relationship: "Head",
          gender: "male",
          date_of_birth: "1974-05-12",
          phone: "+919845011223",
          education_level: "B.Com",
          school_or_college: "University College",
          is_student: false,
          occupation: "Textile Merchant",
          employment_status: "self_employed",
          is_head: true,
          created_at: now,
        },
        {
          id: "mem-demo-2",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-1",
          member_code: "JM-1001-02",
          full_name: "Salma Begum",
          relationship: "Spouse",
          gender: "female",
          date_of_birth: "1979-08-20",
          phone: "+919845011224",
          education_level: "B.A.",
          school_or_college: null,
          is_student: false,
          occupation: "Homemaker",
          employment_status: "homemaker",
          is_head: false,
          created_at: now,
        },
        {
          id: "mem-demo-3",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-1",
          member_code: "JM-1001-03",
          full_name: "Zaid Rahman",
          relationship: "Son",
          gender: "male",
          date_of_birth: "2004-11-02",
          phone: "+919845011225",
          education_level: "B.Tech CS",
          school_or_college: "JNNCE Shivamogga",
          is_student: true,
          occupation: "Student",
          employment_status: "student",
          is_head: false,
          created_at: now,
        },
        {
          id: "mem-demo-4",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-2",
          member_code: "JM-1002-01",
          full_name: "Mohammed Ismail",
          relationship: "Head",
          gender: "male",
          date_of_birth: "1982-02-14",
          phone: "+919845022334",
          education_level: "B.E. Civil",
          school_or_college: "NITK Surathkal",
          is_student: false,
          occupation: "Civil Engineer",
          employment_status: "employed",
          is_head: true,
          created_at: now,
        },
        {
          id: "mem-demo-5",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-3",
          member_code: "JM-1003-01",
          full_name: "Fathima Beevi",
          relationship: "Head",
          gender: "female",
          date_of_birth: "1971-09-09",
          phone: "+919845033445",
          education_level: "SSLC",
          school_or_college: null,
          is_student: false,
          occupation: "Tailoring",
          employment_status: "self_employed",
          is_head: true,
          created_at: now,
        },
        {
          id: "mem-demo-6",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-3",
          member_code: "JM-1003-02",
          full_name: "Imran Khan",
          relationship: "Son",
          gender: "male",
          date_of_birth: "2001-03-19",
          phone: "+919845033446",
          education_level: "BCA",
          school_or_college: "Sahyadri College",
          is_student: false,
          occupation: "Job Seeker",
          employment_status: "unemployed",
          is_head: false,
          created_at: now,
        },
      ],
      committee: [
        {
          id: "com-demo-1",
          masjid_id: "demo-masjid-1",
          full_name: "Haji Yusuf Ahmed",
          phone: "+919845000101",
          designation: "President / Mutawalli",
          role_code: "president",
          responsibilities: "Overall Masjid governance and final approvals",
          term_start: "2025-01-01",
          term_end: "2027-12-31",
          is_active: true,
          permissions: [...ROLE_DEFAULT_PERMISSIONS.president],
          created_at: now,
        },
        {
          id: "com-demo-2",
          masjid_id: "demo-masjid-1",
          full_name: "Rashid Hussain",
          phone: "+919845000102",
          designation: "General Secretary",
          role_code: "secretary",
          responsibilities: "Administration, meeting minutes, and Jamaat registry",
          term_start: "2025-01-01",
          term_end: "2027-12-31",
          is_active: true,
          permissions: [...ROLE_DEFAULT_PERMISSIONS.secretary],
          created_at: now,
        },
        {
          id: "com-demo-3",
          masjid_id: "demo-masjid-1",
          full_name: "Farooq Sheriff",
          phone: "+919845000103",
          designation: "Treasurer",
          role_code: "treasurer",
          responsibilities: "Donations, monthly contributions, expenses, and receipts",
          term_start: "2025-01-01",
          term_end: "2027-12-31",
          is_active: true,
          permissions: [...ROLE_DEFAULT_PERMISSIONS.treasurer],
          created_at: now,
        },
        {
          id: "com-demo-4",
          masjid_id: "demo-masjid-1",
          full_name: "Maulana Bilal Nadwi",
          phone: "+919845000104",
          designation: "Chief Imam",
          role_code: "imam",
          responsibilities: "Daily prayers, Jumu'ah khutbah, Ramadan & religious guidance",
          term_start: "2024-06-01",
          term_end: null,
          is_active: true,
          permissions: [...ROLE_DEFAULT_PERMISSIONS.imam],
          created_at: now,
        },
        {
          id: "com-demo-5",
          masjid_id: "demo-masjid-1",
          full_name: "Maulana Yunus Qasmi",
          phone: "+919845000105",
          designation: "Sadar Muallim",
          role_code: "sadar_muallim",
          responsibilities: "Madrasa teaching, exams and results",
          term_start: "2025-01-01",
          term_end: null,
          is_active: true,
          permissions: [...ROLE_DEFAULT_PERMISSIONS.sadar_muallim],
          created_at: now,
        },
      ],
      digitalIds: [
        {
          id: "did-demo-1",
          masjid_id: "demo-masjid-1",
          household_id: "hh-demo-1",
          member_id: "mem-demo-1",
          card_number: "ID-JUM-1001",
          status: "active",
          issued_at: now,
        },
      ],
    };
  }
  return globalForDemo.__nextgenDemoState;
}

export async function getActiveDemoMasjid(): Promise<MasjidRow> {
  const session = await getDemoSession();
  const state = getDemoState();
  if (session) {
    const owned = state.masjids.find(
      (m) => m.created_by === session.userId && m.status === "active"
    );
    if (owned) return owned;
    const office = getDemoCommitteeRecord(session);
    const served = state.masjids.find((m) => m.id === office?.masjid_id);
    if (served) return served;
  }
  return state.masjids.find((m) => m.status === "active") ?? state.masjids[0];
}

function isOfficeOpen(c: DemoCommitteeMember): boolean {
  const status = getDemoState().masjids.find((m) => m.id === c.masjid_id)?.status;
  return c.is_active && !isTermOver(c.term_end) && status === "active";
}

/** Why a number that holds a role is kept out, as private.role_access() decides it for real. */
export function getDemoClosedAccess(
  session: DemoSession | null
): { reason: ClosedReason; masjidName: string } | null {
  if (!session || getDemoCommitteeRecord(session) || isDemoJamaatMember(session)) return null;
  const state = getDemoState();
  const own = state.masjids.filter((m) => m.created_by === session.userId);
  if (own.some((m) => m.status === "active")) return null;
  if (own.length > 0) {
    // Newest first, so a new request comes before one that was declined.
    const { status, name } = own[0];
    return {
      reason: status === "pending" ? "awaiting_approval" : status === "archived" ? "declined" : "suspended",
      masjidName: name,
    };
  }
  const office = state.committee.find((c) => c.phone === session.phone);
  const family = state.households.find((h) => h.phone === session.phone)
    ?? state.members.find((m) => m.phone === session.phone);
  const masjid = state.masjids.find((m) => m.id === (office ?? family)?.masjid_id);
  if (!masjid) return null;
  const reason: ClosedReason =
    masjid.status === "pending"
      ? "awaiting_approval"
      : masjid.status !== "active"
      ? "suspended"
      : office?.is_active
      ? "term_ended"
      : "removed";
  return { reason, masjidName: masjid.name };
}

/** The office held by the signed-in number, unless they registered a masjid of their own. */
export function getDemoCommitteeRecord(
  session: DemoSession | null
): DemoCommitteeMember | null {
  if (!session) return null;
  const state = getDemoState();
  if (state.masjids.some((m) => m.created_by === session.userId)) return null;
  return state.committee.find((c) => c.phone === session.phone && isOfficeOpen(c)) ?? null;
}

/** True when the number belongs to a registered family and holds no office. */
export function isDemoJamaatMember(session: DemoSession | null): boolean {
  if (!session || getDemoCommitteeRecord(session)) return false;
  const state = getDemoState();
  if (state.masjids.some((m) => m.created_by === session.userId)) return false;
  const isOpen = (masjidId: string) =>
    state.masjids.some((m) => m.id === masjidId && m.status === "active");
  return (
    state.households.some((h) => h.phone === session.phone && isOpen(h.masjid_id)) ||
    state.members.some((m) => m.phone === session.phone && isOpen(m.masjid_id))
  );
}

/** The preview has no real sign-in, so a live site must ask for it by name. */
export function isDemoAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_MODE === "true";
}

export async function getDemoSession(): Promise<DemoSession | null> {
  const cookieStore = await cookies();
  // Checked after the cookie is read, so the build never saves these pages as signed out.
  if (!isDemoAllowed()) return null;
  const raw = cookieStore.get(DEMO_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DemoSession;
    if (parsed.userId && parsed.phone) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function setDemoSession(session: DemoSession): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(DEMO_COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearDemoSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_COOKIE);
}

export function createDemoMasjid(params: {
  masjid_code: string;
  name: string;
  slug: string;
  address: string;
  village_town: string;
  district: string;
  state: string;
  pin_code: string;
  contact_number: string;
  email: string | null;
  registration_number: string | null;
  registration_details: string | null;
  default_language: LanguageCode;
  created_by: string;
}): MasjidRow {
  const state = getDemoState();
  const now = new Date().toISOString();
  const row: MasjidRow = {
    id: `demo-masjid-${Date.now()}`,
    masjid_code: params.masjid_code,
    name: params.name,
    slug: params.slug,
    registration_number: params.registration_number,
    registration_details: params.registration_details,
    logo_url: null,
    address: params.address,
    village_town: params.village_town,
    district: params.district,
    state: params.state,
    pin_code: params.pin_code,
    country: "India",
    contact_number: params.contact_number,
    email: params.email,
    default_language: params.default_language,
    status: "pending",
    created_by: params.created_by,
    approved_by: null,
    approved_at: null,
    created_at: now,
    updated_at: now,
  };
  state.masjids.unshift(row);
  return row;
}

export function upsertDemoProfile(params: {
  auth_user_id: string;
  full_name: string;
  phone: string;
  designation: string;
  address: string | null;
  preferred_language: LanguageCode;
}): ProfileRow {
  const state = getDemoState();
  const now = new Date().toISOString();
  const existing = state.profiles[params.auth_user_id];
  const row: ProfileRow = {
    id: existing?.id ?? `demo-profile-${Date.now()}`,
    auth_user_id: params.auth_user_id,
    full_name: params.full_name,
    phone: params.phone,
    email: existing?.email ?? null,
    avatar_url: existing?.avatar_url ?? null,
    designation: params.designation,
    address: params.address,
    preferred_language: params.preferred_language,
    is_active: true,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  state.profiles[params.auth_user_id] = row;
  return row;
}

export function updateDemoMasjidStatus(masjidId: string, status: MasjidStatus): boolean {
  const state = getDemoState();
  const target = state.masjids.find((m) => m.id === masjidId);
  if (!target) return false;
  target.status = status;
  target.updated_at = new Date().toISOString();
  if (status === "active") {
    target.approved_at = new Date().toISOString();
    target.approved_by = "demo-platform-admin";
  }
  return true;
}

// -----------------------------------------------------------------------------
// Phase 2 Demo CRUD Helpers
// -----------------------------------------------------------------------------

export function addDemoHousehold(params: {
  masjid_id: string;
  head_of_family: string;
  phone: string;
  address: string;
  ward_area: string;
  occupation: string | null;
  education_summary: string | null;
  employment_summary: string | null;
  status: HouseholdStatus;
}): DemoHousehold {
  const state = getDemoState();
  const count = state.households.filter((h) => h.masjid_id === params.masjid_id).length;
  const householdCode = `HH-${1001 + count}`;
  const now = new Date().toISOString();
  const hh: DemoHousehold = {
    id: `hh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    masjid_id: params.masjid_id,
    household_code: householdCode,
    head_of_family: params.head_of_family,
    phone: params.phone,
    address: params.address,
    ward_area: params.ward_area,
    occupation: params.occupation,
    education_summary: params.education_summary,
    employment_summary: params.employment_summary,
    status: params.status,
    created_at: now,
  };
  state.households.unshift(hh);

  // Automatically register head of family as member #1
  state.members.unshift({
    id: `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    masjid_id: params.masjid_id,
    household_id: hh.id,
    member_code: `JM-${householdCode.replace("HH-", "")}-01`,
    full_name: params.head_of_family,
    relationship: "Head",
    gender: "male",
    date_of_birth: null,
    phone: params.phone,
    education_level: params.education_summary,
    school_or_college: null,
    is_student: false,
    occupation: params.occupation,
    employment_status: "employed",
    is_head: true,
    created_at: now,
  });

  return hh;
}

export function addDemoMember(params: {
  masjid_id: string;
  household_id: string;
  full_name: string;
  relationship: string;
  gender: "male" | "female" | "other";
  date_of_birth: string | null;
  phone: string | null;
  education_level: string | null;
  school_or_college: string | null;
  is_student: boolean;
  occupation: string | null;
  employment_status: EmploymentStatus;
  is_head: boolean;
}): DemoHouseholdMember | null {
  const state = getDemoState();
  const hh = state.households.find((h) => h.id === params.household_id);
  if (!hh) return null;
  const existingCount = state.members.filter((m) => m.household_id === hh.id).length;
  const suffix = String(existingCount + 1).padStart(2, "0");
  const member: DemoHouseholdMember = {
    id: `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    masjid_id: params.masjid_id,
    household_id: hh.id,
    member_code: `JM-${hh.household_code.replace("HH-", "")}-${suffix}`,
    full_name: params.full_name,
    relationship: params.relationship,
    gender: params.gender,
    date_of_birth: params.date_of_birth,
    phone: params.phone,
    education_level: params.education_level,
    school_or_college: params.school_or_college,
    is_student: params.is_student,
    occupation: params.occupation,
    employment_status: params.employment_status,
    is_head: params.is_head,
    created_at: new Date().toISOString(),
  };
  state.members.push(member);
  return member;
}

export function removeDemoMember(memberId: string): boolean {
  const state = getDemoState();
  const idx = state.members.findIndex((m) => m.id === memberId);
  if (idx === -1) return false;
  state.members.splice(idx, 1);
  return true;
}

export function addDemoCommitteeMember(params: {
  masjid_id: string;
  full_name: string;
  phone: string;
  role_code: string;
  designation: string;
  responsibilities: string | null;
  term_start: string | null;
  term_end: string | null;
}): DemoCommitteeMember {
  const state = getDemoState();
  const member: DemoCommitteeMember = {
    id: `com-${Date.now()}`,
    masjid_id: params.masjid_id,
    full_name: params.full_name,
    phone: params.phone,
    role_code: params.role_code,
    designation: params.designation,
    responsibilities: params.responsibilities,
    term_start: params.term_start,
    term_end: params.term_end,
    is_active: true,
    permissions: [...(ROLE_DEFAULT_PERMISSIONS[params.role_code] ?? ["records.view"])],
    created_at: new Date().toISOString(),
  };
  state.committee.unshift(member);
  return member;
}

export function setDemoCommitteeAccess(
  committeeId: string,
  active: boolean,
  termEnd: string | null
): boolean {
  const member = getDemoState().committee.find((c) => c.id === committeeId);
  if (!member) return false;
  member.is_active = active;
  member.term_end = termEnd;
  return true;
}

export function toggleDemoCommitteePermission(
  committeeId: string,
  permissionCode: string
): boolean {
  const state = getDemoState();
  const member = state.committee.find((c) => c.id === committeeId);
  if (!member) return false;
  const has = member.permissions.includes(permissionCode);
  member.permissions = has
    ? member.permissions.filter((p) => p !== permissionCode)
    : [...member.permissions, permissionCode];
  return true;
}

export function issueDemoDigitalId(masjidId: string, memberId: string): DemoDigitalId | null {
  const state = getDemoState();
  const existing = state.digitalIds.find(
    (d) => d.member_id === memberId && d.status === "active"
  );
  if (existing) return existing;
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return null;
  const masjid = state.masjids.find((m) => m.id === masjidId);
  const tag = (masjid?.masjid_code ?? "MSJ").slice(0, 3);
  const count = state.digitalIds.filter((d) => d.masjid_id === masjidId).length;
  const card: DemoDigitalId = {
    id: `did-${Date.now()}`,
    masjid_id: masjidId,
    household_id: member.household_id,
    member_id: member.id,
    card_number: `ID-${tag}-${1001 + count}`,
    status: "active",
    issued_at: new Date().toISOString(),
  };
  state.digitalIds.unshift(card);
  return card;
}
