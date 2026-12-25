import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { Otp } from "./otp.model.js";
import { AppError } from "../../utils/AppError.js";
import { sendOtpSms } from "../../utils/sms.js";

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const INVALID_OTP = "OTP expired or invalid";

// "key" separates different OTP purposes, e.g. "signup:9876543210"
export async function issueOtp(key, phone, purposeText) {
  const existing = await Otp.findOne({ phone: key });
  if (existing && Date.now() - existing.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    throw new AppError("Please wait a minute before requesting another OTP", 429);
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = await bcrypt.hash(otp, 8);
  const lastSentAt = new Date();
  const expiresAt = new Date(lastSentAt.getTime() + OTP_EXPIRY_MS);

  await Otp.findOneAndUpdate(
    { phone: key },
    {
      otpHash,
      attempts: 0,
      lastSentAt,
      expiresAt,
    },
    { upsert: true }
  );

  try {
    await sendOtpSms(phone, otp, purposeText);
  } catch (error) {
    const currentOtp = { phone: key, otpHash };
    if (existing) {
      await Otp.updateOne(currentOtp, {
        $set: {
          otpHash: existing.otpHash,
          attempts: existing.attempts,
          lastSentAt: existing.lastSentAt,
          expiresAt: existing.expiresAt,
        },
      });
    } else {
      await Otp.deleteOne(currentOtp);
    }
    throw error;
  }
}

export async function consumeOtp(key, otp) {
  const record = await Otp.findOne({ phone: key });
  if (!record || record.expiresAt < new Date()) throw new AppError(INVALID_OTP, 401);

  if (record.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ phone: key });
    throw new AppError("Too many wrong attempts. Please request a new OTP", 429);
  }

  const isCorrect = await bcrypt.compare(otp, record.otpHash);
  if (!isCorrect) {
    record.attempts += 1;
    await record.save();
    throw new AppError(INVALID_OTP, 401);
  }

  await Otp.deleteOne({ phone: key }); // works only once
}