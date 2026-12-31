import { z } from "zod";

export const phoneSchema = z
  .string()
  .trim()
  .min(10, "Enter a valid mobile number (at least 10 digits).")
  .max(16, "Mobile number is too long.")
  .regex(/^[+\d\s-]+$/, "Only digits, spaces, hyphens, and + are allowed.");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export const masjidRegistrationSchema = z.object({
  name: z.string().trim().min(2, "Masjid name is required.").max(120),
  address: z.string().trim().min(4, "Full address is required.").max(300),
  village_town: z.string().trim().min(2, "Village / Town is required.").max(100),
  district: z.string().trim().min(2, "District is required.").max(100),
  state: z.string().trim().min(2, "State is required.").max(100),
  pin_code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
  contact_number: phoneSchema,
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .optional()
    .or(z.literal("")),
  registration_number: z.string().trim().max(100).optional().or(z.literal("")),
  registration_details: z.string().trim().max(500).optional().or(z.literal("")),
  default_language: z.enum(["en", "ar", "kn", "ml"]).default("en"),
});

export const adminProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required.").max(120),
  phone: phoneSchema,
  designation: z.string().trim().min(2, "Designation is required.").max(100),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  preferred_language: z.enum(["en", "ar", "kn", "ml"]).default("en"),
});

export const committeeInviteSchema = z.object({
  full_name: z.string().trim().min(2, "Name is required.").max(120),
  phone: phoneSchema,
  role_code: z.enum([
    "president",
    "secretary",
    "treasurer",
    "imam",
    "education_coordinator",
    "welfare_coordinator",
    "committee_member",
  ]),
  designation: z.string().trim().min(2, "Designation is required.").max(100),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  responsibilities: z.string().trim().max(400).optional().or(z.literal("")),
});

export type MasjidRegistrationInput = z.infer<typeof masjidRegistrationSchema>;
export type AdminProfileInput = z.infer<typeof adminProfileSchema>;
export type CommitteeInviteInput = z.infer<typeof committeeInviteSchema>;
