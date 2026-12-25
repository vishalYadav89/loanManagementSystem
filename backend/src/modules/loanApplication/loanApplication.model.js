import mongoose from "mongoose";
import { tenantPlugin } from "../../plugins/tenantPlugin.js";

const loanApplicationSchema = new mongoose.Schema(
  {
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Borrower",
      required: true,
      index: true,
    },
    loanProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LoanProduct",
      required: true,
    },
    requestedAmount: { type: Number, required: true, min: 1 },
    tenureMonths: { type: Number, required: true, min: 1 },
    purpose: { type: String, trim: true, maxlength: 200 },
    status: {
      type: String,
      enum: ["APPLIED", "RECOMMENDED", "APPROVED", "REJECTED", "CANCELLED"],
      default: "APPLIED",
      index: true,
    },
    review: {
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reviewedAt: Date,
      note: String,
    },
    rejectionReason: String,
  },
  { timestamps: true }
);

loanApplicationSchema.plugin(tenantPlugin);

export const LoanApplication = mongoose.model("LoanApplication", loanApplicationSchema);