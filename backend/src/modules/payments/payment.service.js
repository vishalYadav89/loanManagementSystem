import mongoose from "mongoose";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { runWithTenant } from "../../utils/tenantContext.js";
import { Borrower } from "../borrowers/borrower.model.js";
import { Loan } from "../loans/loan.model.js";
import { formatPaise } from "../loans/emiCalculator.js";
import { Payment } from "./payment.model.js";

async function borrowerForUser(user) {
  if (user.role !== "BORROWER") return null;
  const borrower = await Borrower.findOne({ userId: user._id });
  if (!borrower) throw new AppError("Borrower profile not found", 404);
  return borrower;
}

async function findScopedLoan(user, loanId) {
  if (!mongoose.isValidObjectId(loanId)) throw new AppError("Loan not found", 404);
  const borrower = await borrowerForUser(user);
  const filter = { _id: loanId };
  if (borrower) filter.borrowerId = borrower._id;
  const loan = await Loan.findOne(filter);
  if (!loan) throw new AppError("Loan not found", 404);
  return { loan, borrower };
}

function installmentRemaining(loan, installmentNumber) {
  const installment = loan.installments.find((item) => item.number === installmentNumber);
  if (!installment) throw new AppError("EMI not found", 404);
  if (installment.status === "PAID") throw new AppError("EMI is already paid", 409);

  const paid = installment.paidAmountPaise ?? 0;
  const remaining = installment.amountPaise - paid;
  if (remaining <= 0) throw new AppError("EMI is already paid", 409);
  return { installment, remaining, paid };
}

async function settleInstallment(loan, installmentNumber, amountPaise) {
  const { installment, remaining } = installmentRemaining(loan, installmentNumber);
  if (amountPaise > remaining) {
    throw new AppError("Payment amount exceeds the remaining EMI balance", 400);
  }

  installment.paidAmountPaise = (installment.paidAmountPaise ?? 0) + amountPaise;
  if (installment.paidAmountPaise >= installment.amountPaise) {
    installment.status = "PAID";
    installment.paidAt = new Date();
  } else {
    installment.status = "PENDING";
  }

  if (loan.installments.every((item) => item.status === "PAID")) {
    loan.status = "CLOSED";
  }
  await loan.save();
  return installment;
}

function paymentSummary(payment) {
  return {
    id: payment._id,
    loanId: payment.loanId,
    installmentNumber: payment.installmentNumber,
    amount: formatPaise(payment.amountPaise),
    amountPaise: payment.amountPaise,
    provider: payment.provider,
    providerOrderId: payment.providerOrderId,
    providerPaymentId: payment.providerPaymentId,
    providerReference: payment.providerReference,
    method: payment.method,
    status: payment.status,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
  };
}

export async function createOrder(user, { loanId, installmentNumber, amountPaise }) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError("Razorpay is not configured", 500);
  }

  const { loan, borrower } = await findScopedLoan(user, loanId);
  const { remaining } = installmentRemaining(loan, installmentNumber);
  const requestedAmount = amountPaise ?? remaining;
  if (requestedAmount > remaining) {
    throw new AppError("Payment amount exceeds the remaining EMI balance", 400);
  }

  const razorpay = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
  const receipt = `loan_${String(loan.loanNumber).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20)}_${installmentNumber}`;
  const providerOrder = await razorpay.orders.create({
    amount: requestedAmount,
    currency: "INR",
    receipt,
    notes: {
      loanId: String(loan._id),
      installmentNumber: String(installmentNumber),
      organizationId: String(user.organizationId),
    },
  });

  const payment = await Payment.create({
    loanId: loan._id,
    borrowerId: borrower?._id ?? (await Borrower.findOne({ _id: loan.borrowerId }))?._id,
    installmentNumber,
    amountPaise: requestedAmount,
    provider: "RAZORPAY",
    providerOrderId: providerOrder.id,
    status: "CREATED",
  });

  return {
    id: payment._id,
    keyId: env.RAZORPAY_KEY_ID,
    orderId: providerOrder.id,
    amount: requestedAmount,
    currency: "INR",
  };
}

export async function verifyPayment(user, data) {
  if (!env.RAZORPAY_KEY_SECRET) {
    throw new AppError("Razorpay is not configured", 500);
  }

  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
    .digest("hex");

  const actual = Buffer.from(data.razorpay_signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actual.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(actual, expectedBuffer)
  ) {
    throw new AppError("Invalid Razorpay signature", 400);
  }

  const payment = await Payment.findOne({ providerOrderId: data.razorpay_order_id });
  if (!payment) throw new AppError("Payment order not found", 404);

  const { loan } = await findScopedLoan(user, payment.loanId);
  if (payment.status === "PAID") return paymentSummary(payment);

  await settleInstallment(loan, payment.installmentNumber, payment.amountPaise);
  payment.providerPaymentId = data.razorpay_payment_id;
  payment.providerSignature = data.razorpay_signature;
  payment.status = "PAID";
  payment.paidAt = new Date();
  await payment.save();
  return paymentSummary(payment);
}

export async function recordManualPayment(user, data) {
  const { loan, borrower } = await findScopedLoan(user, data.loanId);
  await settleInstallment(loan, data.installmentNumber, data.amountPaise);

  const payment = await Payment.create({
    loanId: loan._id,
    borrowerId: borrower?._id ?? loan.borrowerId,
    installmentNumber: data.installmentNumber,
    amountPaise: data.amountPaise,
    provider: "MANUAL",
    providerReference: data.reference,
    method: data.method,
    status: "PAID",
    paidAt: new Date(),
  });

  return paymentSummary(payment);
}

export async function listPayments(user) {
  const filter = {};
  if (user.role === "BORROWER") {
    const borrower = await borrowerForUser(user);
    filter.borrowerId = borrower._id;
  }
  const payments = await Payment.find(filter).sort({ createdAt: -1 });
  return payments.map(paymentSummary);
}

export async function handleWebhook(signature, rawBody) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError("Razorpay webhook is not configured", 500);
  }

  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(JSON.stringify(rawBody));
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest("hex");
  const actual = Buffer.from(signature || "");
  const expectedBuffer = Buffer.from(expected);
  if (
    actual.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(actual, expectedBuffer)
  ) {
    throw new AppError("Invalid Razorpay webhook signature", 400);
  }

  const event = JSON.parse(body.toString("utf8"));
  const entity = event.payload?.payment?.entity;
  if (!entity) return;

  const payment = await Payment.findOne({
    providerOrderId: entity.order_id,
  }).setOptions({ skipTenant: true });
  if (!payment) return;

  await runWithTenant(payment.organizationId, async () => {
    if (event.event === "payment.failed") {
      if (payment.status !== "PAID") {
        payment.status = "FAILED";
        payment.providerPaymentId = entity.id;
        payment.failedReason = entity.error_description || entity.error_reason || "Payment failed";
        await payment.save();
      }
      return;
    }

    if (event.event !== "payment.captured" || payment.status === "PAID") return;
    if (entity.amount !== payment.amountPaise) {
      throw new AppError("Webhook payment amount mismatch", 400);
    }

    const loan = await Loan.findOne({ _id: payment.loanId });
    if (!loan) throw new AppError("Loan not found", 404);
    await settleInstallment(loan, payment.installmentNumber, payment.amountPaise);
    payment.providerPaymentId = entity.id;
    payment.method = entity.method;
    payment.status = "PAID";
    payment.paidAt = new Date();
    await payment.save();
  });
}
