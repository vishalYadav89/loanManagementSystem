import mongoose from "mongoose";

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ORG_ADMIN: "ORG_ADMIN",
  STAFF: "STAFF",
  BORROWER: "BORROWER",
};

const userSchema = new mongoose.Schema(
  {
    name: {
        type: String,
        required: true,
        trim: true
        },
    phone: {
        type: String,
        required: true,
        unique: true,
        match: [/^[6-9]\d{9}$/, "Invalid mobile number"],
    },
    email: {
        type: String,
        lowercase: true,
        trim: true
    },
    role: {
        type: String,
        enum: Object.values(ROLES),
        required: true
    },
    organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organization",
        index: true,
        required: function () {
        return this.role !== ROLES.SUPER_ADMIN;
      },
    },
    isActive: {
        type: Boolean,
        default: true },
        lastLoginAt: Date
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);