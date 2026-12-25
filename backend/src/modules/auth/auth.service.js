import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { User, ROLES } from "../users/user.model.js";
import { Organization } from "../organizations/organization.model.js";
import { Otp } from "./otp.model.js";
import { issueOtp } from "./otp.service.js";

const MAX_ATTEMPTS = 5;
const INVALID_OTP = "OTP expired or invalid";

export const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  phone: user.phone,
  email: user.email,
  role: user.role,
  organizationId: user.organizationId,
});

export async function assertOrganizationActive(user) {
  if (user.role === ROLES.SUPER_ADMIN) return;
  const org = await Organization.findById(user.organizationId);
  if (!org || org.status !== "ACTIVE") {
    throw new AppError("Your organization is not active", 403);
  }
}

const signToken = (user) =>
  jwt.sign(
    { role: user.role, organizationId: user.organizationId },
    env.JWT_SECRET,
    { subject: String(user._id), expiresIn: env.JWT_EXPIRES_IN }
  );

export async function requestOtp(phone) {
  // Same response whether or not the number is registered (privacy)
  const user = await User.findOne({ phone, isActive: true });
  if (!user) return;

  await issueOtp(phone, phone, "login");
}

export async function verifyOtp(phone, otp) {
  const record = await Otp.findOne({ phone });
  if (!record || record.expiresAt < new Date()) {
    throw new AppError(INVALID_OTP, 401);
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ phone });
    throw new AppError("Too many wrong attempts. Please request a new OTP", 429);
  }

  const isCorrect = await bcrypt.compare(otp, record.otpHash);
  if (!isCorrect) {
    record.attempts += 1;
    await record.save();
    throw new AppError(INVALID_OTP, 401);
  }

  await Otp.deleteOne({ phone }); // OTP can be used only once

  const user = await User.findOne({ phone, isActive: true });
  if (!user) throw new AppError(INVALID_OTP, 401);

  await assertOrganizationActive(user);

  user.lastLoginAt = new Date();
  await user.save();

  return { token: signToken(user), user: publicUser(user) };
}