import mongoose from "mongoose";
import { tenantPlugin } from "../../plugins/tenantPlugin.js";

const installmentSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    principalPaise: { type: Number, required: true },
    interestPaise: { type: Number, required: true },
    amountPaise: { type: Number, required: true },
    balanceAfterPaise: { type: Number, required: true },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    paidAt: Date,
    status: {
      type: String,
      enum: ["PENDING", "PAID", "OVERDUE"],
      default: "PENDING",
    },
  },
  { _id: false }
);

const loanSchema = new mongoose.Schema(
  {
    loanNumber: { type: String, required: true },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LoanApplication",
      required: true,
      unique: true,
    },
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
    principalAmount: { type: Number, required: true, min: 1 },
    tenureMonths: { type: Number, required: true, min: 1 },
    annualInterestRate: { type: Number, required: true, min: 0 },
    interestType: {
      type: String,
      enum: ["REDUCING", "FLAT"],
      required: true,
    },
    emiAmount: { type: String, required: true },
    totalInterest: { type: String, required: true },
    totalPayable: { type: String, required: true },
    installments: { type: [installmentSchema], required: true },
    startDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["ACTIVE", "CLOSED", "DEFAULTED"],
      default: "ACTIVE",
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

loanSchema.plugin(tenantPlugin);
loanSchema.index({ organizationId: 1, borrowerId: 1 });
loanSchema.index({ organizationId: 1, status: 1 });
loanSchema.index({ organizationId: 1, loanNumber: 1 }, { unique: true });

export const Loan = mongoose.model("Loan", loanSchema);
