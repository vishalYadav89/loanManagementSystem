import mongoose from "mongoose";
import { tenantPlugin } from "../../plugins/tenantPlugin.js";

const required = { type: String, required: true, trim: true };

const borrowerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    address: {
      line1: required,
      city: required,
      state: required,
      pincode: required,
    },
    // PAN: encrypted copy + last 4 characters for display + fingerprint for duplicate check
    panEncrypted: { type: String, required: true },
    panLast4: { type: String, required: true },
    panHash: { type: String, required: true },
    bank: {
      accountHolderName: required,
      accountNumberEncrypted: { type: String, required: true },
      accountLast4: { type: String, required: true },
      ifsc: required,
      bankName: required,
    },
    monthlyIncome: { type: Number, required: true, min: 0 },
    occupation: required,
    source: { type: String, enum: ["ORG_CREATED", "SELF_SIGNUP"], required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

borrowerSchema.plugin(tenantPlugin);

// Same PAN cannot be registered twice inside one lender
borrowerSchema.index({ organizationId: 1, panHash: 1 }, { unique: true });

export const Borrower = mongoose.model("Borrower", borrowerSchema);