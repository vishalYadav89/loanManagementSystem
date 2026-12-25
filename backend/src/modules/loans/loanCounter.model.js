import mongoose from "mongoose";

const loanCounterSchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    unique: true,
  },
  sequence: { type: Number, default: 0 },
});

export const LoanCounter = mongoose.model("LoanCounter", loanCounterSchema);
