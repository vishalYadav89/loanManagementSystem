import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./loan.service.js";

export const create = asyncHandler(async (req, res) => {
  const loan = await service.createLoan(req.user, req.body.applicationId);
  res.status(201).json({ success: true, loan });
});

export const list = asyncHandler(async (req, res) => {
  const loans = await service.listLoans(req.user);
  res.json({ success: true, loans });
});

export const listEmis = asyncHandler(async (req, res) => {
  const emis = await service.listEmis(req.user, req.params.id);
  res.json({ success: true, emis });
});

export const collections = asyncHandler(async (req, res) => {
  const result = await service.listCollections(req.collectionQuery);
  res.json({ success: true, ...result });
});
