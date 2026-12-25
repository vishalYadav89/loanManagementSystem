import { z } from "zod";

export const estimateSchema = z.object({
  loanProductId: z.string().min(1, "Loan product is required"),
  amount: z.number().int().positive(),
  tenureMonths: z.number().int().min(1).max(360),
});

export const applySchema = estimateSchema.extend({
  purpose: z.string().trim().max(200).optional(),
});

export const reviewSchema = z
  .object({
    decision: z.enum(["RECOMMEND", "REJECT"]),
    note: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.decision !== "REJECT" || (d.note && d.note.length >= 5), {
    message: "A reason (at least 5 characters) is required to reject",
    path: ["note"],
  });