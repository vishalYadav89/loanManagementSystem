import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./organization.service.js";

export const register = asyncHandler(async (req, res) => {
  const org = await service.registerOrganization(req.body);
  res.status(201).json({
    success: true,
    message: "Registration submitted. You will be notified after review.",
    organizationId: org._id,
  });
});

export const list = asyncHandler(async (req, res) => {
  const organizations = await service.listOrganizations(req.query.status);
  res.json({ success: true, organizations });
});

export const getOne = asyncHandler(async (req, res) => {
  const organization = await service.getOrganization(req.params.id);
  res.json({ success: true, organization });
});

export const approve = asyncHandler(async (req, res) => {
  const organization = await service.approveOrganization(req.params.id, req.user);
  res.json({ success: true, message: "Organization approved", organization });
});

export const reject = asyncHandler(async (req, res) => {
  const organization = await service.rejectOrganization(req.params.id, req.body.reason);
  res.json({ success: true, message: "Organization rejected", organization });
});

export const suspend = asyncHandler(async (req, res) => {
  const organization = await service.suspendOrganization(req.params.id);
  res.json({ success: true, message: "Organization suspended", organization });
});

export const reactivate = asyncHandler(async (req, res) => {
  const organization = await service.reactivateOrganization(req.params.id);
  res.json({ success: true, message: "Organization reactivated", organization });
});

export const myOrganization = asyncHandler(async (req, res) => {
  const organization = await service.getMyOrganization(req.user);
  res.json({ success: true, organization });
});