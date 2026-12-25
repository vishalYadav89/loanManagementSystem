import { z } from "zod";

const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required"),
  type: z.enum(["NBFC", "COOPERATIVE_SOCIETY", "OTHER"]),
  registrationNumber: z.string().trim().min(3, "Registration number is required"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone,
  address: z.object({
    line1: z.string().trim().min(2),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  }),
  authorizedRepresentative: z.object({
    name: z.string().trim().min(2),
    designation: z.string().trim().min(2),
    phone,
  }),
  admin: z.object({
    name: z.string().trim().min(2, "Admin name is required"),
    phone,
    email: z.string().trim().toLowerCase().email().optional(),
  }),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(5, "Please give a reason (at least 5 characters)"),
});