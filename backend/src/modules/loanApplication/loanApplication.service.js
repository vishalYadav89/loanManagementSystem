import mongoose from "mongoose";
import { LoanApplication } from "./loanApplication.model.js";
import { LoanProduct } from "../loanProducts/loanProduct.model.js";
import { Borrower } from "../borrowers/borrower.model.js";
import { Organization } from "../organizations/organization.model.js";
import { buildSchedule, formatPaise } from "../loans/emiCalculator.js";
import { AppError } from "../../utils/AppError.js";

const OPEN_STATUSES = ["APPLIED", "RECOMMENDED"];
const ALL_STATUSES = ["APPLIED", "RECOMMENDED", "APPROVED", "REJECTED", "CANCELLED"];

// Only safe fields are populated. We never include the borrower's PAN or bank data.
const POPULATE = [
  { path: "loanProductId", select: "name interestType annualInterestRate" },
  {
    path: "borrowerId",
    select: "userId monthlyIncome occupation",
    populate: { path: "userId", select: "name phone" },
  },
];

async function getProduct(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return LoanProduct.findById(id);
}

function checkAgainstProduct(product, amount, tenureMonths) {
  if (!product || !product.isActive) throw new AppError("Loan product not available", 404);
  if (amount < product.minAmount || amount > product.maxAmount) {
    throw new AppError(
      `Amount must be between ${product.minAmount} and ${product.maxAmount}`,
      400
    );
  }
  if (tenureMonths < product.minTenureMonths || tenureMonths > product.maxTenureMonths) {
    throw new AppError(
      `Tenure must be between ${product.minTenureMonths} and ${product.maxTenureMonths} months`,
      400
    );
  }
}

// Borrowers can only ever see their own applications
async function scopeFilter(user) {
  if (user.role !== "BORROWER") return {};
  const borrower = await Borrower.findOne({ userId: user._id });
  return { borrowerId: borrower ? borrower._id : null };
}

async function findOrFail(id, user) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Application not found", 404);
  const filter = { _id: id, ...(await scopeFilter(user)) };
  const application = await LoanApplication.findOne(filter);
  if (!application) throw new AppError("Application not found", 404);
  return application;
}

export async function estimate(user, { loanProductId, amount, tenureMonths }) {
  const product = await getProduct(loanProductId);
  checkAgainstProduct(product, amount, tenureMonths);

  const org = await Organization.findById(user.organizationId);
  const plan = buildSchedule({
    principal: amount,
    annualRate: product.annualInterestRate,
    tenureMonths,
    interestType: product.interestType,
    startDate: new Date(),
    dueDay: org.emiDueDay,
  });

  return {
    productName: product.name,
    interestType: product.interestType,
    annualInterestRate: product.annualInterestRate,
    amount,
    tenureMonths,
    emi: formatPaise(plan.emiAmountPaise),
    totalInterest: formatPaise(plan.totalInterestPaise),
    totalPayable: formatPaise(plan.totalPayablePaise),
    firstDueDate: plan.installments[0].dueDate,
  };
}

export async function apply(user, data) {
  const borrower = await Borrower.findOne({ userId: user._id });
  if (!borrower) throw new AppError("Borrower profile not found", 404);

  const product = await getProduct(data.loanProductId);
  checkAgainstProduct(product, data.amount, data.tenureMonths);

  const alreadyOpen = await LoanApplication.exists({
    borrowerId: borrower._id,
    status: { $in: OPEN_STATUSES },
  });
  if (alreadyOpen) throw new AppError("You already have an application under review", 409);

  return LoanApplication.create({
    borrowerId: borrower._id,
    loanProductId: product._id,
    requestedAmount: data.amount,
    tenureMonths: data.tenureMonths,
    purpose: data.purpose,
  });
}

export async function list(user, status) {
  if (status && !ALL_STATUSES.includes(status)) {
    throw new AppError("Invalid status filter", 400);
  }
  const filter = { ...(await scopeFilter(user)) };
  if (status) filter.status = status;

  return LoanApplication.find(filter).sort({ createdAt: -1 }).populate(POPULATE);
}

export async function getOne(id, user) {
  const application = await findOrFail(id, user);
  return application.populate(POPULATE);
}

export async function review(id, user, { decision, note }) {
  const application = await findOrFail(id, user);
  if (application.status !== "APPLIED") {
    throw new AppError("Only applications in APPLIED status can be reviewed", 400);
  }

  application.status = decision === "RECOMMEND" ? "RECOMMENDED" : "REJECTED";
  if (decision === "REJECT") application.rejectionReason = note;
  application.review = { reviewedBy: user._id, reviewedAt: new Date(), note };
  await application.save();
  return application;
}

export async function cancel(id, user) {
  const application = await findOrFail(id, user);
  if (application.status !== "APPLIED") {
    throw new AppError("Only applications that are not yet reviewed can be cancelled", 400);
  }
  application.status = "CANCELLED";
  await application.save();
  return application;
}