import { z } from "zod";
import { phoneSchema } from "./phase1";

export const householdSchema = z.object({
  head_of_family: z.string().trim().min(2, "Head of family name is required.").max(120),
  phone: phoneSchema,
  address: z.string().trim().min(4, "Address is required.").max(300),
  ward_area: z.string().trim().min(1, "Ward / Area is required.").max(100),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  education_summary: z.string().trim().max(160).optional().or(z.literal("")),
  employment_summary: z.string().trim().max(160).optional().or(z.literal("")),
  status: z.enum(["active", "inactive", "transferred", "pending"]).default("active"),
});

export const householdMemberSchema = z.object({
  household_id: z.string().trim().min(1),
  full_name: z.string().trim().min(2, "Member name is required.").max(120),
  relationship: z.string().trim().min(2, "Relationship is required.").max(60),
  gender: z.enum(["male", "female", "other"]).default("male"),
  date_of_birth: z.string().trim().optional().or(z.literal("")),
  phone: z.string().trim().max(16).optional().or(z.literal("")),
  education_level: z.string().trim().max(100).optional().or(z.literal("")),
  school_or_college: z.string().trim().max(160).optional().or(z.literal("")),
  is_student: z.boolean().default(false),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  employment_status: z
    .enum([
      "employed",
      "self_employed",
      "unemployed",
      "student",
      "retired",
      "homemaker",
      "other",
    ])
    .default("other"),
  is_head: z.boolean().default(false),
});

export const committeeMemberSchema = z.object({
  full_name: z.string().trim().min(2, "Name is required.").max(120),
  phone: phoneSchema,
  role_code: z.enum([
    "masjid_super_admin",
    "president",
    "secretary",
    "treasurer",
    "imam",
    "sadar_muallim",
    "education_coordinator",
    "welfare_coordinator",
    "committee_member",
  ]),
  designation: z.string().trim().min(2, "Designation is required.").max(100),
  responsibilities: z.string().trim().max(400).optional().or(z.literal("")),
  term_start: z.string().trim().optional().or(z.literal("")),
  term_end: z.string().trim().optional().or(z.literal("")),
});

export const bulkHouseholdRowSchema = z.object({
  head_of_family: z.string().trim().min(2),
  phone: z.string().trim().min(8),
  address: z.string().trim().min(2),
  ward_area: z.string().trim().min(1),
  occupation: z.string().trim().optional().default(""),
  education_summary: z.string().trim().optional().default(""),
  employment_summary: z.string().trim().optional().default(""),
});

export type HouseholdInput = z.infer<typeof householdSchema>;
export type HouseholdMemberInput = z.infer<typeof householdMemberSchema>;
export type CommitteeMemberInput = z.infer<typeof committeeMemberSchema>;
export type BulkHouseholdRowInput = z.infer<typeof bulkHouseholdRowSchema>;
