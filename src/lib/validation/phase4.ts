import { z } from "zod";

export const donationSchema = z.object({
  donor_name: z.string().trim().min(2, "Donor name is required.").max(120),
  fund_id: z.string().trim().optional().or(z.literal("")),
  household_id: z.string().trim().optional().or(z.literal("")),
  category: z.enum(["general", "zakat", "sadaqah", "ramadan", "building", "education", "welfare"]),
  amount_inr: z.coerce.number().positive("Amount must be greater than 0."),
  payment_method: z.enum(["cash", "upi", "bank_transfer", "cheque", "online"]),
  donated_on: z.string().trim().min(6),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(2, "Expense title is required.").max(140),
  category: z.string().trim().min(2, "Category is required.").max(80),
  vendor: z.string().trim().max(120).optional().or(z.literal("")),
  amount_inr: z.coerce.number().positive("Amount must be greater than 0."),
  payment_method: z.enum(["cash", "upi", "bank_transfer", "cheque", "online"]),
  spent_on: z.string().trim().min(6),
});

export const salarySchema = z.object({
  staff_name: z.string().trim().min(2, "Staff name is required.").max(120),
  designation: z.string().trim().min(2, "Designation is required.").max(80),
  month_label: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Enter the month like 2027-01."),
  amount_inr: z.coerce.number().positive("Amount must be greater than 0."),
});

export const createFundSchema = z.object({
  name: z.string().trim().min(2, "Fund name is required.").max(80),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  category: z.enum(["general", "zakat", "sadaqah", "ramadan", "building", "education", "welfare"]),
  target_amount_inr: z.coerce.number().nonnegative().optional(),
});

export const updateMainFundAmountSchema = z.object({
  amount_inr: z.coerce.number().positive("Monthly fund amount must be greater than 0."),
  month_label: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Enter the month like 2027-01."),
  update_pending: z.boolean().optional(),
});

export type DonationInput = z.infer<typeof donationSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type SalaryInput = z.infer<typeof salarySchema>;
export type CreateFundInput = z.infer<typeof createFundSchema>;
export type UpdateMainFundAmountInput = z.infer<typeof updateMainFundAmountSchema>;
