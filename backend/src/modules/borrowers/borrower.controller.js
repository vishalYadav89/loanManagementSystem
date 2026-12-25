import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./borrower.service.js";

export const sendRegistrationOtp = asyncHandler(async (req, res) => {
  await service.sendBorrowerRegistrationOtp(
    req.user.organizationId,
    req.body.phone
  );
  res.json({ success: true, message: "Verification code sent" });
});

export const create = asyncHandler(async (req, res) => {
  const borrower = await service.createOrganizationBorrower(
    req.user.organizationId,
    req.body,
    req.user._id
  );
  res.status(201).json({ success: true, borrower });
});

export const list = asyncHandler(async (req, res) => {
  const borrowers = await service.listBorrowers();
  res.json({ success: true, borrowers });
});

export const getOne = asyncHandler(async (req, res) => {
  const borrower = await service.getBorrower(req.params.id);
  res.json({ success: true, borrower });
});

export const me = asyncHandler(async (req, res) => {
  const borrower = await service.getMyProfile(req.user);
  res.json({ success: true, borrower });
});