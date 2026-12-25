import { z } from "zod";

const base = z.object({
  name: z.string().trim().min(2, "Product name is required"),
  description: z.string().trim().max(500).optional(),
  interestType: z.enum(["REDUCING", "FLAT"]),
  annualInterestRate: z.number().min(0).max(60),
  minAmount: z.number().int().positive(),
  maxAmount: z.number().int().positive(),
  minTenureMonths: z.number().int().min(1).max(360),
  maxTenureMonths: z.number().int().min(1).max(360),
  latePenalty: z.object({
    mode: z.enum(["FIXED", "PERCENT_OF_EMI"]),
    value: z.number().min(0),
  }),
});

export const createProductSchema = base;

// For updates, every field is optional
export const updateProductSchema = base.extend({ isActive: z.boolean() }).partial();