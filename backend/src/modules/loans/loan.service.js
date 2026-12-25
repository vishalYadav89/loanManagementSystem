import mongoose from "mongoose";
import { Loan } from "./loan.model.js";
import { LoanCounter } from "./loanCounter.model.js";
import { LoanApplication } from "../loanApplication/loanApplication.model.js";
import { LoanProduct } from "../loanProducts/loanProduct.model.js";
import { Organization } from "../organizations/organization.model.js";
import { Borrower } from "../borrowers/borrower.model.js";
import { User } from "../users/user.model.js";
import { buildSchedule, formatPaise } from "./emiCalculator.js";
import { AppError } from "../../utils/AppError.js";

export async function createLoan(user, applicationId) {
  if (!mongoose.isValidObjectId(applicationId)) {
    throw new AppError("Application not found", 404);
  }

  const application = await LoanApplication.findById(applicationId);
  if (!application) throw new AppError("Application not found", 404);
  if (application.status !== "RECOMMENDED") {
    throw new AppError("Only RECOMMENDED applications can be approved", 400);
  }

  const existingLoan = await Loan.findOne({ applicationId: application._id });
  if (existingLoan) throw new AppError("A loan already exists for this application", 409);

  const product = await LoanProduct.findById(application.loanProductId);
  if (!product || !product.isActive) {
    throw new AppError("Loan product not available", 404);
  }

  const org = await Organization.findById(user.organizationId);
  const startDate = new Date();
  const schedule = buildSchedule({
    principal: application.requestedAmount,
    annualRate: product.annualInterestRate,
    tenureMonths: application.tenureMonths,
    interestType: product.interestType,
    startDate,
    dueDay: org?.emiDueDay ?? 5,
  });
  const counter = await LoanCounter.findOneAndUpdate(
    { organizationId: user.organizationId },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const loan = await Loan.create({
    loanNumber: `LN-${String(counter.sequence).padStart(6, "0")}`,
    applicationId: application._id,
    borrowerId: application.borrowerId,
    loanProductId: application.loanProductId,
    principalAmount: application.requestedAmount,
    tenureMonths: application.tenureMonths,
    annualInterestRate: product.annualInterestRate,
    interestType: product.interestType,
    emiAmount: formatPaise(schedule.emiAmountPaise),
    totalInterest: formatPaise(schedule.totalInterestPaise),
    totalPayable: formatPaise(schedule.totalPayablePaise),
    installments: schedule.installments,
    startDate,
    approvedBy: user._id,
  });

  application.status = "APPROVED";
  application.review = {
    ...(application.review?.toObject?.() ?? application.review ?? {}),
    reviewedBy: user._id,
    reviewedAt: startDate,
  };
  await application.save();

  return loan;
}

async function loanFilter(user) {
  if (user.role !== "BORROWER") return {};
  const borrower = await Borrower.findOne({ userId: user._id });
  return { borrowerId: borrower?._id ?? null };
}

function loanSummary(loan) {
  return {
    id: loan._id,
    loanNumber: loan.loanNumber,
    status: loan.status,
    emiAmount: loan.emiAmount,
    firstDueDate: loan.installments[0]?.dueDate ?? null,
  };
}

export async function listLoans(user) {
  const loans = await Loan.find(await loanFilter(user)).sort({ createdAt: -1 });
  return loans.map(loanSummary);
}

export async function listEmis(user, loanId) {
  if (!mongoose.isValidObjectId(loanId)) throw new AppError("Loan not found", 404);
  const loan = await Loan.findOne({ _id: loanId, ...(await loanFilter(user)) });
  if (!loan) throw new AppError("Loan not found", 404);

  const now = Date.now();
  let changed = false;
  for (const installment of loan.installments) {
    if (
      installment.status === "PENDING" &&
      installment.dueDate.getTime() < now
    ) {
      installment.status = "OVERDUE";
      changed = true;
    }
  }
  if (changed) await loan.save();

  return loan.installments.map((installment) => ({
    number: installment.number,
    dueDate: installment.dueDate,
    amount: formatPaise(installment.amountPaise),
    paidAmount: formatPaise(installment.paidAmountPaise ?? 0),
    remainingAmount: formatPaise(
      installment.amountPaise - (installment.paidAmountPaise ?? 0)
    ),
    status: installment.status,
  }));
}

export async function listCollections({ status, page, limit }) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const skip = (page - 1) * limit;
  const selectedStatus =
    status === "ALL" ? [] : [{ $match: { collectionStatus: status } }];

  const [result] = await Loan.aggregate([
    { $match: { status: { $in: ["ACTIVE", "DEFAULTED"] } } },
    { $unwind: "$installments" },
    {
      $match: {
        $expr: {
          $lt: [
            { $ifNull: ["$installments.paidAmountPaise", 0] },
            "$installments.amountPaise",
          ],
        },
      },
    },
    {
      $set: {
        remainingAmountPaise: {
          $subtract: [
            "$installments.amountPaise",
            { $ifNull: ["$installments.paidAmountPaise", 0] },
          ],
        },
        collectionStatus: {
          $cond: [
            { $lt: ["$installments.dueDate", today] },
            "OVERDUE",
            "UPCOMING",
          ],
        },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalEmis: { $sum: 1 },
              outstandingAmountPaise: { $sum: "$remainingAmountPaise" },
              overdueEmis: {
                $sum: { $cond: [{ $eq: ["$collectionStatus", "OVERDUE"] }, 1, 0] },
              },
              overdueAmountPaise: {
                $sum: {
                  $cond: [
                    { $eq: ["$collectionStatus", "OVERDUE"] },
                    "$remainingAmountPaise",
                    0,
                  ],
                },
              },
              upcomingEmis: {
                $sum: { $cond: [{ $eq: ["$collectionStatus", "UPCOMING"] }, 1, 0] },
              },
              upcomingAmountPaise: {
                $sum: {
                  $cond: [
                    { $eq: ["$collectionStatus", "UPCOMING"] },
                    "$remainingAmountPaise",
                    0,
                  ],
                },
              },
            },
          },
          { $project: { _id: 0 } },
        ],
        data: [
          ...selectedStatus,
          { $sort: { "installments.dueDate": 1, loanNumber: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: Borrower.collection.name,
              localField: "borrowerId",
              foreignField: "_id",
              pipeline: [{ $project: { userId: 1 } }],
              as: "borrower",
            },
          },
          { $unwind: { path: "$borrower", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: User.collection.name,
              localField: "borrower.userId",
              foreignField: "_id",
              pipeline: [{ $project: { name: 1, phone: 1 } }],
              as: "borrowerUser",
            },
          },
          { $unwind: { path: "$borrowerUser", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              loanId: "$_id",
              loanNumber: 1,
              installmentNumber: "$installments.number",
              dueDate: "$installments.dueDate",
              amountPaise: "$installments.amountPaise",
              paidAmountPaise: { $ifNull: ["$installments.paidAmountPaise", 0] },
              remainingAmountPaise: 1,
              status: "$collectionStatus",
              borrower: {
                name: "$borrowerUser.name",
                phone: "$borrowerUser.phone",
              },
            },
          },
        ],
        count: [...selectedStatus, { $count: "total" }],
      },
    },
  ]);

  const summary = result.summary[0] ?? {
    totalEmis: 0,
    outstandingAmountPaise: 0,
    overdueEmis: 0,
    overdueAmountPaise: 0,
    upcomingEmis: 0,
    upcomingAmountPaise: 0,
  };
  const total = result.count[0]?.total ?? 0;

  return {
    summary,
    collections: result.data.map((item) => ({
      ...item,
      amount: formatPaise(item.amountPaise),
      paidAmount: formatPaise(item.paidAmountPaise),
      remainingAmount: formatPaise(item.remainingAmountPaise),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
