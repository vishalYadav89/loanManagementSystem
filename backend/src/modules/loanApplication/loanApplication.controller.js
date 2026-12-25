import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./loanApplication.service.js";

export const estimate = asyncHandler(async (req, res) => {
  const result = await service.estimate(req.user, req.body);
  res.json({ success: true, estimate: result });
});

export const apply = asyncHandler(async (req, res) => {
  const application = await service.apply(req.user, req.body);
  res.status(201).json({ success: true, application });
});

export const list = asyncHandler(async (req, res) => {
  const applications = await service.list(req.user, req.query.status);
  res.json({ success: true, applications });
});

export const getOne = asyncHandler(async (req, res) => {
  const application = await service.getOne(req.params.id, req.user);
  res.json({ success: true, application });
});

export const review = asyncHandler(async (req, res) => {
  const application = await service.review(req.params.id, req.user, req.body);
  res.json({ success: true, application });
});

export const cancel = asyncHandler(async (req, res) => {
  const application = await service.cancel(req.params.id, req.user);
  res.json({ success: true, application });
});