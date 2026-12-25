import mongoose from "mongoose";
import { Borrower } from "./borrower.model.js";
import { User, ROLES } from "../users/user.model.js";
import { Organization } from "../organizations/organization.model.js";
import { issueOtp, consumeOtp } from "../auth/otp.service.js";
import { encrypt, blindIndex } from "../../utils/encryption.js";
import { runWithTenant } from "../../utils/tenantContext.js";
import { AppError } from "../../utils/AppError.js";

// What the API is allowed to show. Full PAN / account number are NEVER returned.
function toBorrower(b, user) {
  return {
    id: b._id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    isActive: user.isActive,
    address: b.address,
    pan: `XXXXXX${b.panLast4}`,
    bank: {
      accountHolderName: b.bank.accountHolderName,
      bankName: b.bank.bankName,
      ifsc: b.bank.ifsc,
      accountNumber: `XXXXXX${b.bank.accountLast4}`,
    },
    monthlyIncome: b.monthlyIncome,
    occupation: b.occupation,
    source: b.source,
    createdAt: b.createdAt,
  };
}

function registrationOtpKey(organizationId, phone) {
  return `borrower-registration:${organizationId}:${phone}`;
}

export async function sendBorrowerRegistrationOtp(organizationId, phone) {
  if (await User.exists({ phone })) {
    throw new AppError("This mobile number is already registered", 409);
  }
  await issueOtp(
    registrationOtpKey(organizationId, phone),
    phone,
    "borrower registration"
  );
}

export async function createOrganizationBorrower(organizationId, data, createdBy) {
  await consumeOtp(registrationOtpKey(organizationId, data.phone), data.otp);
  const { otp, ...profile } = data;
  return createBorrower(organizationId, profile, "ORG_CREATED", createdBy);
}

// One function used by BOTH ways of creating a borrower
export async function createBorrower(organizationId, data, source, createdBy) {
  if (await User.exists({ phone: data.phone })) {
    throw new AppError("This mobile number is already registered", 409);
  }

  return runWithTenant(organizationId, async () => {
    const panHash = blindIndex(data.pan);
    if (await Borrower.exists({ panHash })) {
      throw new AppError("A borrower with this PAN already exists", 409);
    }

    const user = await User.create({
      name: data.name,
      phone: data.phone,
      email: data.email,
      role: ROLES.BORROWER,
      organizationId,
    });

    try {
      const borrower = await Borrower.create({
        userId: user._id,
        address: data.address,
        panEncrypted: encrypt(data.pan),
        panLast4: data.pan.slice(-4),
        panHash,
        bank: {
          accountHolderName: data.bank.accountHolderName,
          accountNumberEncrypted: encrypt(data.bank.accountNumber),
          accountLast4: data.bank.accountNumber.slice(-4),
          ifsc: data.bank.ifsc,
          bankName: data.bank.bankName,
        },
        monthlyIncome: data.monthlyIncome,
        occupation: data.occupation,
        source,
        createdBy: createdBy ?? user._id,
      });
      return toBorrower(borrower, user);
    } catch (err) {
      await User.deleteOne({ _id: user._id }); // undo, so no half-created borrower
      throw err;
    }
  });
}

export async function listBorrowers() {
  const items = await Borrower.find().sort({ createdAt: -1 }).populate("userId");
  return items.filter((b) => b.userId).map((b) => toBorrower(b, b.userId));
}

export async function getBorrower(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Borrower not found", 404);
  const borrower = await Borrower.findById(id).populate("userId");
  if (!borrower || !borrower.userId) throw new AppError("Borrower not found", 404);
  return toBorrower(borrower, borrower.userId);
}

export async function getMyProfile(user) {
  const borrower = await Borrower.findOne({ userId: user._id }).populate("userId");
  if (!borrower) throw new AppError("Borrower profile not found", 404);
  return toBorrower(borrower, borrower.userId);
}

// ---------- Self sign-up through the organization's link ----------

async function getActiveOrgBySlug(slug) {
  const org = await Organization.findOne({ slug: slug.toLowerCase(), status: "ACTIVE" });
  if (!org) throw new AppError("This signup link is not valid", 404);
  return org;
}

export async function getJoinInfo(slug) {
  const org = await getActiveOrgBySlug(slug);
  return { organizationName: org.name };
}

export async function sendSignupOtp(slug, phone) {
  await getActiveOrgBySlug(slug);
  if (await User.exists({ phone })) {
    throw new AppError("This mobile number is already registered. Please log in.", 409);
  }
  await issueOtp(`signup:${phone}`, phone, "signup");
}

export async function signupBorrower(slug, data) {
  const org = await getActiveOrgBySlug(slug);
  const { otp, ...profile } = data;
  await consumeOtp(`signup:${profile.phone}`, otp);
  return createBorrower(org._id, profile, "SELF_SIGNUP", null);
}