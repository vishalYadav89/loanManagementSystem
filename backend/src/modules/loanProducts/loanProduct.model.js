import mongoose from "mongoose";
import { tenantPlugin } from "../../plugins/tenantPlugin.js";

const loanProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    interestType: { type: String, enum: ["REDUCING", "FLAT"], required: true },
    annualInterestRate: { type: Number, required: true, min: 0, max: 60 },
    minAmount: { type: Number, required: true, min: 1 },
    maxAmount: { type: Number, required: true, min: 1 },
    minTenureMonths: { type: Number, required: true, min: 1 },
    maxTenureMonths: { type: Number, required: true, min: 1 },
    latePenalty: {
      mode: { type: String, enum: ["FIXED", "PERCENT_OF_EMI"], default: "FIXED" },
      value: { type: Number, min: 0, default: 0 },
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Automatic organization isolation (Phase 2 plugin)
loanProductSchema.plugin(tenantPlugin);

// Two different lenders may both have a "Personal Loan",
// but one lender cannot have two with the same name
loanProductSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const LoanProduct = mongoose.model("LoanProduct", loanProductSchema);