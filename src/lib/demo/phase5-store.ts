export type ApprovalStatus = "pending" | "approved" | "rejected" | "disbursed" | "completed";

export interface DemoScholarship {
  id: string;
  masjid_id: string;
  student_name: string;
  institution: string;
  course_level: string;
  academic_score: string;
  requested_amount_inr: number;
  status: ApprovalStatus;
}

export interface DemoWelfare {
  id: string;
  masjid_id: string;
  beneficiary_name: string;
  category: "Medical" | "Emergency" | "Food Kit" | "Marriage Aid" | "Financial";
  requested_amount_inr: number;
  summary: string;
  status: ApprovalStatus;
}

export interface DemoMarriage {
  id: string;
  masjid_id: string;
  groom_name: string;
  bride_name: string;
  nikah_date: string;
  venue: string;
  contact_phone: string;
  status: ApprovalStatus;
}

export interface DemoJobSeeker {
  id: string;
  masjid_id: string;
  candidate_name: string;
  qualification: string;
  skills: string;
  phone: string;
  employment_status: "seeking" | "placed" | "training";
}

export interface DemoProperty {
  id: string;
  masjid_id: string;
  name: string;
  property_type: "Land" | "Building" | "Commercial Shop" | "Equipment";
  location: string;
  valuation_inr: number;
}

export interface DemoMaintenance {
  id: string;
  masjid_id: string;
  property_name: string;
  issue: string;
  estimated_cost_inr: number;
  status: "open" | "in_progress" | "resolved";
}

interface Phase5State {
  scholarships: DemoScholarship[];
  welfare: DemoWelfare[];
  marriages: DemoMarriage[];
  jobSeekers: DemoJobSeeker[];
  properties: DemoProperty[];
  maintenance: DemoMaintenance[];
}

const g = globalThis as typeof globalThis & { __nextgenPhase5State?: Phase5State };

export function getPhase5State(): Phase5State {
  if (!g.__nextgenPhase5State) {
    g.__nextgenPhase5State = {
      scholarships: [
        {
          id: "sch-1",
          masjid_id: "demo-masjid-1",
          student_name: "Zaid Rahman",
          institution: "JNNCE Shivamogga",
          course_level: "B.Tech CS (3rd Year)",
          academic_score: "8.6 CGPA",
          requested_amount_inr: 15000,
          status: "approved",
        },
        {
          id: "sch-2",
          masjid_id: "demo-masjid-1",
          student_name: "Aisha Siddiqua",
          institution: "Govt. PU College",
          course_level: "2nd PUC Science",
          academic_score: "92%",
          requested_amount_inr: 8000,
          status: "pending",
        },
      ],
      welfare: [
        {
          id: "wel-1",
          masjid_id: "demo-masjid-1",
          beneficiary_name: "Confidential Case #W-101",
          category: "Medical",
          requested_amount_inr: 12000,
          summary: "Post-surgery medication & hospital follow-up support.",
          status: "approved",
        },
        {
          id: "wel-2",
          masjid_id: "demo-masjid-1",
          beneficiary_name: "Confidential Case #W-102",
          category: "Food Kit",
          requested_amount_inr: 2500,
          summary: "Monthly essential ration assistance for elderly couple.",
          status: "pending",
        },
      ],
      marriages: [
        {
          id: "mar-1",
          masjid_id: "demo-masjid-1",
          groom_name: "Salman Faris",
          bride_name: "Maryam Fatima",
          nikah_date: "2027-01-24",
          venue: "Masjid Main Hall",
          contact_phone: "+919845077112",
          status: "approved",
        },
        {
          id: "mar-2",
          masjid_id: "demo-masjid-1",
          groom_name: "Ameenuddin",
          bride_name: "Hafsa Begum",
          nikah_date: "2027-02-14",
          venue: "Community Hall",
          contact_phone: "+919845077118",
          status: "pending",
        },
      ],
      jobSeekers: [
        {
          id: "job-1",
          masjid_id: "demo-masjid-1",
          candidate_name: "Imran Khan",
          qualification: "BCA",
          skills: "React, SQL, Excel, Tally",
          phone: "+919845033446",
          employment_status: "seeking",
        },
        {
          id: "job-2",
          masjid_id: "demo-masjid-1",
          candidate_name: "Nadeem Pasha",
          qualification: "ITI Electrical",
          skills: "Wiring, Solar Panel Setup, AC Repair",
          phone: "+919845088221",
          employment_status: "training",
        },
      ],
      properties: [
        {
          id: "prop-1",
          masjid_id: "demo-masjid-1",
          name: "Main Masjid Building & Wudu Complex",
          property_type: "Building",
          location: "Main Road, Thirthahalli",
          valuation_inr: 18500000,
        },
        {
          id: "prop-2",
          masjid_id: "demo-masjid-1",
          name: "Commercial Shops Row (4 Units)",
          property_type: "Commercial Shop",
          location: "Masjid Cross Road",
          valuation_inr: 6200000,
        },
      ],
      maintenance: [
        {
          id: "mnt-1",
          masjid_id: "demo-masjid-1",
          property_name: "Main Masjid Building",
          issue: "Replace courtyard LED floodlights",
          estimated_cost_inr: 5500,
          status: "open",
        },
        {
          id: "mnt-2",
          masjid_id: "demo-masjid-1",
          property_name: "Wudu Complex",
          issue: "Repair 3 leaking taps",
          estimated_cost_inr: 1200,
          status: "in_progress",
        },
      ],
    };
  }
  return g.__nextgenPhase5State;
}
