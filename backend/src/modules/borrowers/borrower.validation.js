import { z } from "zod";

const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

const profileFields = {
  name: z.string().trim().min(2, "Name is required"),
  phone,
  email: z.string().trim().toLowerCase().email().optional(),
  address: z.object({
    line1: z.string().trim().min(2),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  }),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid PAN, like ABCDE1234F"),
  bank: z.object({
    accountHolderName: z.string().trim().min(2),
    accountNumber: z.string().trim().regex(/^\d{9,18}$/, "Account number must be 9 to 18 digits"),
    ifsc: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code"),
    bankName: z.string().trim().min(2),
  }),
  monthlyIncome: z.number().int().min(0),
  occupation: z.string().trim().min(2),
};

const verifiedProfileFields = {
  ...profileFields,
  otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
};

export const createBorrowerSchema = z.object(verifiedProfileFields);

export const signupSchema = z.object(verifiedProfileFields);

export const sendOtpSchema = z.object({ phone });