import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { sendOtp, loginWithOtp, me } from "./auth.controller.js";

const router = Router();

const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

router.post("/send-otp", otpLimiter, validate(z.object({ phone })), sendOtp);

router.post(
  "/verify-otp",
  otpLimiter,
  validate(
    z.object({
      phone,
      otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
    })
  ),
  loginWithOtp
);

router.get("/me", authenticate, me);

export default router;