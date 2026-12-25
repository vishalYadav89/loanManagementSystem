import { z } from "zod";

export const createLoanSchema = z.object({
  applicationId: z.string().trim().min(1, "Application ID is required"),
});

export const collectionsQuerySchema = z.object({
  status: z.enum(["ALL", "OVERDUE", "UPCOMING"]).default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
