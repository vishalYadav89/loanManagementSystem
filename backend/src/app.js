import orgSettingsRoutes from "./modules/organizations/organization.settings.routes.js";
import loanApplicationRoutes from "./modules/loanApplication/loanApplication.routes.js";
import loanRoutes from "./modules/loans/loan.routes.js";
import borrowerRoutes from "./modules/borrowers/borrower.routes.js";
import borrowerJoinRoutes from "./modules/borrowers/borrower.join.routes.js";
import staffRoutes from "./modules/staff/staff.routes.js";
import loanProductRoutes from "./modules/loanProducts/loanProduct.routes.js";
import organizationRoutes from "./modules/organizations/organization.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import { webhook as paymentWebhook } from "./modules/payments/payment.controller.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
if (env.NODE_ENV === "development") app.use(morgan("dev"));

// Razorpay webhooks need the RAW body for signature verification.
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  paymentWebhook
);

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Loan SaaS API running" });
});

app.use("/api/auth", authRoutes);

app.use("/api/organizations/me/settings", orgSettingsRoutes);

app.use("/api/organizations", organizationRoutes);

app.use("/api/staff", staffRoutes);

app.use("/api/loan-products", loanProductRoutes);

app.use("/api/borrowers", borrowerRoutes);

app.use("/api/public/join", borrowerJoinRoutes);

app.use("/api/loan-applications", loanApplicationRoutes);

app.use("/api/loans", loanRoutes);

app.use("/api/payments", paymentRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;