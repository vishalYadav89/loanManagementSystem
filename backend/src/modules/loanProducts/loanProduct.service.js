import mongoose from "mongoose";
import { LoanProduct } from "./loanProduct.model.js";
import { AppError } from "../../utils/AppError.js";

function assertRules(p) {
  if (p.minAmount > p.maxAmount) {
    throw new AppError("Minimum amount cannot be more than maximum amount", 400);
  }
  if (p.minTenureMonths > p.maxTenureMonths) {
    throw new AppError("Minimum tenure cannot be more than maximum tenure", 400);
  }
  if (p.latePenalty?.mode === "PERCENT_OF_EMI" && p.latePenalty.value > 100) {
    throw new AppError("Penalty percentage cannot be more than 100", 400);
  }
}

// No organizationId filter needed below: the tenant plugin adds it automatically
async function findOrFail(id, user) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Loan product not found", 404);
  const product = await LoanProduct.findById(id);
  if (!product || (user.role === "BORROWER" && !product.isActive)) {
    throw new AppError("Loan product not found", 404);
  }
  return product;
}

export async function createProduct(data, user) {
  assertRules(data);
  return LoanProduct.create({ ...data, createdBy: user._id });
}

export async function listProducts(user) {
  // Borrowers only see products they can apply for
  const filter = user.role === "BORROWER" ? { isActive: true } : {};
  return LoanProduct.find(filter).sort({ createdAt: -1 });
}

export const getProduct = (id, user) => findOrFail(id, user);

export async function updateProduct(id, updates, user) {
  const product = await findOrFail(id, user);
  product.set(updates);
  assertRules(product); // re-check the final result, not just the changes
  await product.save();
  return product;
}