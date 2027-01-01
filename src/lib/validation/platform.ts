import { z } from "zod";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/subscription";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const price = z.number({ message: "Enter an amount." }).min(0, "The amount cannot be below zero.").max(10_000_000);

export const paymentSchema = z.object({
  plan_id: z.string().min(1, "Choose a plan."),
  amount: price,
  paid_on: day,
  method: z.enum(Object.keys(PAYMENT_METHODS) as [PaymentMethod, ...PaymentMethod[]]),
  reference: z.string().trim().max(200, "Keep the note under 200 characters."),
  until: day,
});
export type PaymentInput = z.infer<typeof paymentSchema>;

export const subscriptionSchema = z.object({ plan_id: z.string().min(1, "Choose a plan."), until: day });
export type SubscriptionInput = z.infer<typeof subscriptionSchema>;

export const planSchema = z.object({
  name: z.string().trim().min(2, "Enter a plan name.").max(60),
  monthly_price_inr: price.int("Use whole rupees."),
  annual_price_inr: price.int("Use whole rupees."),
});
export type PlanInput = z.infer<typeof planSchema>;
