import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default("1d"),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "Must be 64 hexadecimal characters"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SMS_PROVIDER: z.enum(["console", "msg91"]).default("console"),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_FLOW_TEMPLATE_ID: z.string().optional(),
  MSG91_OTP_VARIABLE: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/).default("var1"),
  MSG91_COUNTRY_CODE: z.string().regex(/^\d{1,3}$/).default("91"),
}).superRefine((values, context) => {
  if (values.SMS_PROVIDER !== "msg91") return;
  if (!values.MSG91_AUTH_KEY?.trim()) {
    context.addIssue({
      code: "custom",
      path: ["MSG91_AUTH_KEY"],
      message: "Required when SMS_PROVIDER=msg91",
    });
  }
  if (!values.MSG91_FLOW_TEMPLATE_ID?.trim()) {
    context.addIssue({
      code: "custom",
      path: ["MSG91_FLOW_TEMPLATE_ID"],
      message: "Required when SMS_PROVIDER=msg91",
    });
  }
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;