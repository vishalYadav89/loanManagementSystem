import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { tenantContext } from "../../middleware/tenantContext.js";
import { authorize } from "../../middleware/authorize.js";
import {
  createBorrowerSchema,
  sendOtpSchema,
} from "./borrower.validation.js";
import * as controller from "./borrower.controller.js";

const router = Router();
const registrationOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
});

router.use(authenticate, tenantContext);

// A borrower looks at their own profile (must be above "/:id")
router.get("/me", authorize("BORROWER"), controller.me);

router.post(
  "/registration-otp",
  registrationOtpLimiter,
  authorize("ORG_ADMIN", "STAFF"),
  validate(sendOtpSchema),
  controller.sendRegistrationOtp
);
router.post("/", authorize("ORG_ADMIN", "STAFF"), validate(createBorrowerSchema), controller.create);
router.get("/", authorize("ORG_ADMIN", "STAFF"), controller.list);
router.get("/:id", authorize("ORG_ADMIN", "STAFF"), controller.getOne);

export default router;