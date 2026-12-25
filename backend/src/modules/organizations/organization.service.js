import mongoose from "mongoose";
import { Organization } from "./organization.model.js";
import { User, ROLES } from "../users/user.model.js";
import { AppError } from "../../utils/AppError.js";
import { sendSms } from "../../utils/sms.js";

const STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"];

async function notify(phone, message) {
  try {
    await sendSms(phone, message);
  } catch (err) {
    console.error("SMS failed:", err.message);
  }
}

async function findOrFail(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Organization not found", 404);
  const org = await Organization.findById(id);
  if (!org) throw new AppError("Organization not found", 404);
  return org;
}

async function changeStatus(id, allowedFrom, newStatus, extra = {}) {
  const org = await findOrFail(id);
  if (!allowedFrom.includes(org.status)) {
    throw new AppError(`Cannot change status from ${org.status} to ${newStatus}`, 400);
  }
  org.status = newStatus;
  Object.assign(org, extra);
  await org.save();
  return org;
}

export async function registerOrganization(data) {
  const [emailTaken, phoneInUse, phonePending] = await Promise.all([
    Organization.exists({ email: data.email }),
    User.exists({ phone: data.admin.phone }),
    Organization.exists({
      "admin.phone": data.admin.phone,
      status: { $in: ["PENDING", "ACTIVE", "SUSPENDED"] },
    }),
  ]);

  if (emailTaken) {
    throw new AppError("An organization with this email is already registered", 409);
  }
  if (phoneInUse || phonePending) {
    throw new AppError("This admin mobile number is already in use", 409);
  }

  return Organization.create(data);
}

export async function listOrganizations(status) {
  if (status && !STATUSES.includes(status)) {
    throw new AppError("Invalid status filter", 400);
  }
  return Organization.find(status ? { status } : {}).sort({ createdAt: -1 });
}

export const getOrganization = (id) => findOrFail(id);

export async function approveOrganization(id, superAdmin) {
  const org = await findOrFail(id);

  if (org.status !== "PENDING") {
    throw new AppError(`Only PENDING organizations can be approved (current: ${org.status})`, 400);
  }

  const phoneTaken = await User.exists({ phone: org.admin.phone });
  if (phoneTaken) {
    throw new AppError("Admin mobile number is already used by another account", 409);
  }

  await User.create({
    name: org.admin.name,
    phone: org.admin.phone,
    email: org.admin.email,
    role: ROLES.ORG_ADMIN,
    organizationId: org._id,
  });

  org.status = "ACTIVE";
  org.approvedBy = superAdmin._id;
  org.approvedAt = new Date();
  org.rejectionReason = undefined;
  await org.save();

  await notify(
    org.admin.phone,
    `${org.name} has been approved. Log in with your mobile number using an OTP.`
  );
  return org;
}

export async function rejectOrganization(id, reason) {
  const org = await changeStatus(id, ["PENDING"], "REJECTED", { rejectionReason: reason });
  await notify(org.admin.phone, `Your registration for ${org.name} was rejected: ${reason}`);
  return org;
}

export const suspendOrganization = (id) => changeStatus(id, ["ACTIVE"], "SUSPENDED");

export const reactivateOrganization = (id) => changeStatus(id, ["SUSPENDED"], "ACTIVE");

export async function getMyOrganization(user) {
  return findOrFail(user.organizationId);
}