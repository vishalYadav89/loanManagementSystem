import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { signupSchema, sendOtpSchema } from "./borrower.validation.js";
import * as service from "./borrower.service.js";

const router = Router();

router.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }));

// Info for the signup page (shows the lender's name)
router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const info = await service.getJoinInfo(req.params.slug);
    res.json({ success: true, ...info });
  })
);

router.post(
  "/:slug/send-otp",
  validate(sendOtpSchema),
  asyncHandler(async (req, res) => {
    await service.sendSignupOtp(req.params.slug, req.body.phone);
    res.json({ success: true, message: "OTP sent" });
  })
);

router.post(
  "/:slug/signup",
  validate(signupSchema),
  asyncHandler(async (req, res) => {
    await service.signupBorrower(req.params.slug, req.body);
    res.status(201).json({
      success: true,
      message: "Account created. You can now log in with your mobile number.",
    });
  })
);

export default router;