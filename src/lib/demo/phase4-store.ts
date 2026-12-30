import { getDemoState } from "@/lib/demo/store";
import { currentMonth } from "@/lib/time";

export type DonationCategory =
  | "general"
  | "zakat"
  | "sadaqah"
  | "ramadan"
  | "building"
  | "education"
  | "welfare";

export type PaymentMethod = "cash" | "upi" | "bank_transfer" | "cheque" | "online";

export interface DemoFund {
  id: string;
  masjid_id: string;
  code: string;
  name: string;
  description: string | null;
  category: DonationCategory | "monthly";
  is_main: boolean;
  is_mandatory: boolean;
  default_amount_inr: number | null;
  target_amount_inr: number | null;
  created_by_role: string;
  created_at: string;
  is_active: boolean;
}

export interface DemoDonation {
  id: string;
  masjid_id: string;
  fund_id?: string | null;
  /** Set when the giver is a registered household; only they see the receipt. */
  household_id?: string | null;
  receipt_number: string;
  donor_name: string;
  category: DonationCategory;
  amount_inr: number;
  payment_method: PaymentMethod;
  donated_on: string;
  notes: string | null;
}

export interface DemoContribution {
  id: string;
  masjid_id: string;
  fund_id?: string;
  household_id: string;
  household_code: string;
  head_of_family: string;
  phone: string;
  month_label: string;
  amount_inr: number;
  status: "paid" | "pending";
  paid_on: string | null;
  receipt_number: string | null;
  last_reminded_at: string | null;
  reminder_count: number;
}

export interface DemoExpense {
  id: string;
  masjid_id: string;
  title: string;
  category: string;
  vendor: string | null;
  amount_inr: number;
  payment_method: PaymentMethod;
  spent_on: string;
}

export interface DemoSalary {
  id: string;
  masjid_id: string;
  staff_name: string;
  designation: string;
  month_label: string;
  amount_inr: number;
  status: "paid" | "pending";
  paid_on: string | null;
}

interface Phase4DemoState {
  funds: DemoFund[];
  donations: DemoDonation[];
  contributions: DemoContribution[];
  expenses: DemoExpense[];
  salaries: DemoSalary[];
  receiptCounter: number;
}

const DEFAULT_MONTH_LABEL = currentMonth();

const g = globalThis as typeof globalThis & { __nextgenPhase4State?: Phase4DemoState };

function createDefaultFunds(masjidId: string): DemoFund[] {
  const now = new Date().toISOString();
  return [
    {
      id: `fund-main-${masjidId}`,
      masjid_id: masjidId,
      code: "monthly_fund",
      name: "Monthly Fund",
      description:
        "Main mandatory monthly Masjid maintenance & operating fund payable by all registered members.",
      category: "monthly",
      is_main: true,
      is_mandatory: true,
      default_amount_inr: 500,
      target_amount_inr: null,
      created_by_role: "System Default",
      created_at: now,
      is_active: true,
    },
    {
      id: `fund-zakat-${masjidId}`,
      masjid_id: masjidId,
      code: "zakat",
      name: "Zakat Fund",
      description: "Obligatory charity reserved for eligible beneficiaries.",
      category: "zakat",
      is_main: false,
      is_mandatory: false,
      default_amount_inr: null,
      target_amount_inr: 100000,
      created_by_role: "Masjid Super Admin",
      created_at: now,
      is_active: true,
    },
    {
      id: `fund-sadaqah-${masjidId}`,
      masjid_id: masjidId,
      code: "sadaqah",
      name: "Sadaqah & General Fund",
      description: "Voluntary donations and general Masjid upkeep.",
      category: "sadaqah",
      is_main: false,
      is_mandatory: false,
      default_amount_inr: null,
      target_amount_inr: null,
      created_by_role: "Masjid Super Admin",
      created_at: now,
      is_active: true,
    },
    {
      id: `fund-building-${masjidId}`,
      masjid_id: masjidId,
      code: "building",
      name: "Building & Renovation Fund",
      description: "Capital works including wudu area and hall upgrades.",
      category: "building",
      is_main: false,
      is_mandatory: false,
      default_amount_inr: null,
      target_amount_inr: 250000,
      created_by_role: "Masjid Super Admin",
      created_at: now,
      is_active: true,
    },
    {
      id: `fund-education-${masjidId}`,
      masjid_id: masjidId,
      code: "education",
      name: "Education & Madrasa Fund",
      description: "Student scholarships and Madrasa learning support.",
      category: "education",
      is_main: false,
      is_mandatory: false,
      default_amount_inr: null,
      target_amount_inr: 50000,
      created_by_role: "Masjid Super Admin",
      created_at: now,
      is_active: true,
    },
  ];
}

export function getPhase4State(): Phase4DemoState {
  if (!g.__nextgenPhase4State) {
    g.__nextgenPhase4State = {
      receiptCounter: 1005,
      funds: createDefaultFunds("demo-masjid-1"),
      donations: [
        {
          id: "don-1",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-zakat-demo-masjid-1",
          household_id: "hh-demo-1",
          receipt_number: "RCP-1001",
          donor_name: "Abdul Rahman Sheikh",
          category: "zakat",
          amount_inr: 25000,
          payment_method: "bank_transfer",
          donated_on: "2026-12-18",
          notes: "Annual Zakat contribution",
        },
        {
          id: "don-2",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-sadaqah-demo-masjid-1",
          household_id: "hh-demo-2",
          receipt_number: "RCP-1002",
          donor_name: "Mohammed Ismail",
          category: "sadaqah",
          amount_inr: 5000,
          payment_method: "upi",
          donated_on: "2026-12-20",
          notes: "Friday Sadaqah",
        },
        {
          id: "don-3",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-building-demo-masjid-1",
          receipt_number: "RCP-1003",
          donor_name: "Haji Yusuf Ahmed",
          category: "building",
          amount_inr: 50000,
          payment_method: "cheque",
          donated_on: "2026-12-22",
          notes: "Wudu area renovation",
        },
        {
          id: "don-4",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-education-demo-masjid-1",
          receipt_number: "RCP-1004",
          donor_name: "Anonymous Well-Wisher",
          category: "education",
          amount_inr: 15000,
          payment_method: "cash",
          donated_on: "2026-12-26",
          notes: "Student scholarship fund",
        },
      ],
      contributions: [
        {
          id: "cnt-1",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-main-demo-masjid-1",
          household_id: "hh-demo-1",
          household_code: "HH-1001",
          head_of_family: "Abdul Rahman Sheikh",
          phone: "+919845011223",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 500,
          status: "paid",
          paid_on: "2026-12-05",
          receipt_number: "RCP-1000",
          last_reminded_at: null,
          reminder_count: 0,
        },
        {
          id: "cnt-2",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-main-demo-masjid-1",
          household_id: "hh-demo-2",
          household_code: "HH-1002",
          head_of_family: "Mohammed Ismail",
          phone: "+919845022334",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 500,
          status: "pending",
          paid_on: null,
          receipt_number: null,
          last_reminded_at: null,
          reminder_count: 0,
        },
        {
          id: "cnt-3",
          masjid_id: "demo-masjid-1",
          fund_id: "fund-main-demo-masjid-1",
          household_id: "hh-demo-3",
          household_code: "HH-1003",
          head_of_family: "Fathima Beevi",
          phone: "+919845033445",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 500,
          status: "pending",
          paid_on: null,
          receipt_number: null,
          last_reminded_at: null,
          reminder_count: 0,
        },
      ],
      expenses: [
        {
          id: "exp-1",
          masjid_id: "demo-masjid-1",
          title: "BESCOM Electricity Bill",
          category: "Electricity",
          vendor: "MESCOM",
          amount_inr: 6400,
          payment_method: "upi",
          spent_on: "2026-12-10",
        },
        {
          id: "exp-2",
          masjid_id: "demo-masjid-1",
          title: "Drinking Water & Filtration Service",
          category: "Water & Maintenance",
          vendor: "PureFlow Services",
          amount_inr: 2800,
          payment_method: "cash",
          spent_on: "2026-12-14",
        },
        {
          id: "exp-3",
          masjid_id: "demo-masjid-1",
          title: "Sound System Repair",
          category: "Maintenance",
          vendor: "A1 Audio",
          amount_inr: 4500,
          payment_method: "upi",
          spent_on: "2026-12-21",
        },
      ],
      salaries: [
        {
          id: "sal-1",
          masjid_id: "demo-masjid-1",
          staff_name: "Maulana Bilal Nadwi",
          designation: "Chief Imam",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 22000,
          status: "paid",
          paid_on: "2026-12-02",
        },
        {
          id: "sal-2",
          masjid_id: "demo-masjid-1",
          staff_name: "Hafiz Salim Qasmi",
          designation: "Muazzin",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 12000,
          status: "paid",
          paid_on: "2026-12-02",
        },
        {
          id: "sal-3",
          masjid_id: "demo-masjid-1",
          staff_name: "Salimuddin",
          designation: "Caretaker",
          month_label: DEFAULT_MONTH_LABEL,
          amount_inr: 9000,
          status: "pending",
          paid_on: null,
        },
      ],
    };
  }

  // Ensure existing global state created before funds existed is hydrated cleanly
  if (!Array.isArray(g.__nextgenPhase4State.funds)) {
    g.__nextgenPhase4State.funds = createDefaultFunds("demo-masjid-1");
  }
  for (const c of g.__nextgenPhase4State.contributions) {
    if (c.phone === undefined) c.phone = "";
    if (c.last_reminded_at === undefined) c.last_reminded_at = null;
    if (c.reminder_count === undefined) c.reminder_count = 0;
  }

  return g.__nextgenPhase4State;
}

export function ensureMainFundForMasjid(masjidId: string): DemoFund {
  const state = getPhase4State();
  let main = state.funds.find((f) => f.masjid_id === masjidId && f.is_main);
  if (!main) {
    main = createDefaultFunds(masjidId)[0];
    state.funds.unshift(main);
  }
  return main;
}

/**
 * Ensures EVERY registered household/member in the Masjid has a Monthly Fund
 * contribution row for the specified month so nobody is missed in the balance list.
 */
export function syncMonthlyContributionsForMasjid(
  masjidId: string,
  monthLabel: string = currentMonth()
): DemoContribution[] {
  const state = getPhase4State();
  const demoState = getDemoState();
  const mainFund = ensureMainFundForMasjid(masjidId);
  const defaultAmount = mainFund.default_amount_inr ?? 500;
  const households = demoState.households.filter((h) => h.masjid_id === masjidId);

  for (const hh of households) {
    const existing = state.contributions.find(
      (c) =>
        c.masjid_id === masjidId &&
        c.household_id === hh.id &&
        c.month_label === monthLabel
    );
    if (existing) {
      // Keep contact details in sync
      existing.phone = hh.phone;
      existing.head_of_family = hh.head_of_family;
      existing.household_code = hh.household_code;
      existing.fund_id = existing.fund_id ?? mainFund.id;
    } else {
      state.contributions.push({
        id: `cnt-${hh.id}-${monthLabel}`,
        masjid_id: masjidId,
        fund_id: mainFund.id,
        household_id: hh.id,
        household_code: hh.household_code,
        head_of_family: hh.head_of_family,
        phone: hh.phone,
        month_label: monthLabel,
        amount_inr: defaultAmount,
        status: "pending",
        paid_on: null,
        receipt_number: null,
        last_reminded_at: null,
        reminder_count: 0,
      });
    }
  }

  return state.contributions
    .filter((c) => c.masjid_id === masjidId && c.month_label === monthLabel)
    .sort((a, b) => {
      if (a.status === b.status) return a.household_code.localeCompare(b.household_code);
      return a.status === "pending" ? -1 : 1;
    });
}

export function nextReceiptNumber(): string {
  const s = getPhase4State();
  const num = `RCP-${s.receiptCounter}`;
  s.receiptCounter += 1;
  return num;
}
