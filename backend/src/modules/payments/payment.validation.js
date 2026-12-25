import { z } from "zod";

export const createOrderSchema = z.object({
  loanId: z.string().trim().min(1, "Loan ID is required"),
  installmentNumber: z.number().int().min(1, "Invalid installment number"),
  amountPaise: z.number().int().positive("Amount must be greater than zero").optional(),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1),
  razorpay_payment_id: z.string().trim().min(1),
  razorpay_signature: z.string().trim().min(1),
});

export const manualPaymentSchema = z.object({
  loanId: z.string().trim().min(1, "Loan ID is required"),
  installmentNumber: z.number().int().min(1, "Invalid installment number"),
  amountPaise: z.number().int().positive("Amount must be greater than zero"),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"]),
  reference: z.string().trim().max(100).optional(),
});
