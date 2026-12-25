import mongoose from "mongoose";
import { tenantPlugin } from "../../plugins/tenantPlugin.js";

const paymentSchema = new mongoose.Schema(
  {
    loanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Loan",
      required: true,
      index: true,
    },
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Borrower",
      required: true,
      index: true,
    },
    installmentNumber: { type: Number, required: true, min: 1 },
    amountPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR" },
    provider: {
      type: String,
      enum: ["RAZORPAY", "MANUAL"],
      required: true,
    },
    providerOrderId: { type: String, unique: true, sparse: true },
    providerPaymentId: { type: String, unique: true, sparse: true },
    providerSignature: String,
    providerReference: String,
    method: String,
    status: {
      type: String,
      enum: ["CREATED", "PENDING", "PAID", "FAILED", "REFUNDED"],
      default: "CREATED",
      index: true,
    },
    paidAt: Date,
    failedReason: String,
  },
  { timestamps: true }
);

paymentSchema.plugin(tenantPlugin);
paymentSchema.index({ organizationId: 1, loanId: 1, installmentNumber: 1 });

export const Payment = mongoose.model("Payment", paymentSchema);
