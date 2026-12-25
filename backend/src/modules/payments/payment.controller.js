import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./payment.service.js";

export const createOrder = asyncHandler(async (req, res) => {
  const order = await service.createOrder(req.user, req.body);
  res.status(201).json({ success: true, order });
});

export const verify = asyncHandler(async (req, res) => {
  const payment = await service.verifyPayment(req.user, req.body);
  res.json({ success: true, payment });
});

export const list = asyncHandler(async (req, res) => {
  const payments = await service.listPayments(req.user);
  res.json({ success: true, payments });
});

export const manual = asyncHandler(async (req, res) => {
  const payment = await service.recordManualPayment(req.user, req.body);
  res.status(201).json({ success: true, payment });
});

export const webhook = asyncHandler(async (req, res) => {
  await service.handleWebhook(req.headers["x-razorpay-signature"], req.body);
  res.json({ success: true });
});
