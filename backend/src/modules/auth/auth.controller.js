import { asyncHandler } from "../../utils/asyncHandler.js";
import { requestOtp, verifyOtp, publicUser } from "./auth.service.js";

export const sendOtp = asyncHandler(async (req, res) => {
  await requestOtp(req.body.phone);
  res.json({
    success: true,
    message: "If this number is registered, an OTP has been sent",
  });
});

export const loginWithOtp = asyncHandler(async (req, res) => {
  const result = await verifyOtp(req.body.phone, req.body.otp);
  res.json({ success: true, ...result });
});

export const me = (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
};