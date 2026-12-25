import mongoose from "mongoose";
import crypto from "node:crypto";

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, lowercase: true },
    type: {
      type: String,
      enum: ["NBFC", "COOPERATIVE_SOCIETY", "OTHER"],
      required: true,
    },
    registrationNumber: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
    },
    authorizedRepresentative: {
      name: String,
      designation: String,
      phone: String,
    },
    admin: {
      name: {
        type: String,
        required: true,
        trim: true
        },
      phone: {
        type: String,
        required: true,
        match: [/^[6-9]\d{9}$/, "Invalid admin mobile number"],
        },
      email: {
        type: String,
        lowercase: true,
        trim: true
        },
    },
    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"],
      default: "PENDING",
      index: true,
    },
    rejectionReason: String,
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId
    },
    approvedAt: Date,
    paymentProvider: {
        type: String,
        enum: ["RAZORPAY"],
        default: "RAZORPAY",
    },
    emiDueDay: { type: Number, min: 1, max: 28, default: 5 },
},
  { timestamps: true }
);

organizationSchema.pre("validate", async function () {
  if (!this.slug && this.name) {
    const base = this.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    this.slug = `${base}-${crypto.randomBytes(3).toString("hex")}`;
  }
});

export const Organization = mongoose.model("Organization", organizationSchema);