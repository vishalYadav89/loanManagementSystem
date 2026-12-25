import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { tenantContext } from "../../middleware/tenantContext.js";
import { authorize } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import {
  createOrderSchema,
  verifyPaymentSchema,
  manualPaymentSchema,
} from "./payment.validation.js";
import * as controller from "./payment.controller.js";

const router = Router();

router.use(authenticate, tenantContext);

router.post(
  "/order",
  authorize("BORROWER", "STAFF", "ORG_ADMIN"),
  validate(createOrderSchema),
  controller.createOrder
);

router.post(
  "/verify",
  authorize("BORROWER", "STAFF", "ORG_ADMIN"),
  validate(verifyPaymentSchema),
  controller.verify
);

router.get("/", authorize("BORROWER", "STAFF", "ORG_ADMIN"), controller.list);

router.post(
  "/manual",
  authorize("STAFF", "ORG_ADMIN"),
  validate(manualPaymentSchema),
  controller.manual
);

export default router;
