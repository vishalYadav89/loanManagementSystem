import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./loanProduct.service.js";

export const create = asyncHandler(async (req, res) => {
  const product = await service.createProduct(req.body, req.user);
  res.status(201).json({ success: true, product });
});

export const list = asyncHandler(async (req, res) => {
  const products = await service.listProducts(req.user);
  res.json({ success: true, products });
});

export const getOne = asyncHandler(async (req, res) => {
  const product = await service.getProduct(req.params.id, req.user);
  res.json({ success: true, product });
});

export const update = asyncHandler(async (req, res) => {
  const product = await service.updateProduct(req.params.id, req.body, req.user);
  res.json({ success: true, product });
});