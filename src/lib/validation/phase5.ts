import { z } from "zod";
import { phoneSchema } from "./phase1";

const name = z.string().trim().min(2, "Name is required.").max(120);
const text = (label: string, max = 160) =>
  z.string().trim().min(1, `${label} is required.`).max(max);
const amount = z.number({ invalid_type_error: "Enter an amount." }).positive("Amount must be greater than 0.");

export const approvalStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "disbursed",
  "completed",
]);

export const scholarshipSchema = z.object({
  student_name: name,
  institution: text("Institution"),
  course_level: text("Course"),
  academic_score: text("Score", 40),
  requested_amount_inr: amount,
});

export const welfareSchema = z.object({
  beneficiary_name: name,
  category: z.enum(["Medical", "Emergency", "Food Kit", "Marriage Aid", "Financial"]),
  requested_amount_inr: z.number().nonnegative("Amount cannot be negative."),
  summary: text("Summary", 1000),
});

export const marriageSchema = z.object({
  groom_name: name,
  bride_name: name,
  nikah_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  venue: text("Venue"),
  contact_phone: phoneSchema,
});

export const jobSeekerSchema = z.object({
  candidate_name: name,
  qualification: text("Qualification"),
  skills: text("Skills", 300),
  phone: phoneSchema,
});

export const propertySchema = z.object({
  name,
  property_type: z.enum(["Land", "Building", "Commercial Shop", "Equipment"]),
  location: text("Location", 200),
  valuation_inr: z.number().nonnegative("Valuation cannot be negative."),
});

export const maintenanceSchema = z.object({
  property_name: text("Property"),
  issue: text("Issue", 500),
  estimated_cost_inr: z.number().nonnegative("Cost cannot be negative."),
});
