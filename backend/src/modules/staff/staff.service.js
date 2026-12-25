import mongoose from "mongoose";
import { User, ROLES } from "../users/user.model.js";
import { AppError } from "../../utils/AppError.js";

export const toStaff = (u) => ({
  id: u._id,
  name: u.name,
  phone: u.phone,
  email: u.email,
  isActive: u.isActive,
  createdAt: u.createdAt,
});

export async function createStaff(organizationId, data) {
  const taken = await User.exists({ phone: data.phone });
  if (taken) throw new AppError("This mobile number is already registered", 409);

  const staff = await User.create({
    ...data,
    role: ROLES.STAFF,
    organizationId,
  });
  return toStaff(staff);
}

export async function listStaff(organizationId) {
  const staff = await User.find({ organizationId, role: ROLES.STAFF }).sort({
    createdAt: -1,
  });
  return staff.map(toStaff);
}

export async function setStaffActive(organizationId, id, isActive) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Staff member not found", 404);

  // organizationId + role in the filter: an admin can only touch their OWN staff
  const staff = await User.findOne({ _id: id, organizationId, role: ROLES.STAFF });
  if (!staff) throw new AppError("Staff member not found", 404);

  staff.isActive = isActive;
  await staff.save();
  return toStaff(staff);
}