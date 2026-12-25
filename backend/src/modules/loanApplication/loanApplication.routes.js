import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { tenantContext } from "../../middleware/tenantContext.js";
import { authorize } from "../../middleware/authorize.js";
import { estimateSchema, applySchema, reviewSchema } from "./loanApplication.validation.js";
import * as controller from "./loanApplication.controller.js";

const router = Router();

router.use(authenticate, tenantContext);

const everyone = authorize("BORROWER", "STAFF", "ORG_ADMIN");

router.post("/estimate", everyone, validate(estimateSchema), controller.estimate);
router.post("/", authorize("BORROWER"), validate(applySchema), controller.apply);
router.get("/", everyone, controller.list);
router.get("/:id", everyone, controller.getOne);
router.patch("/:id/review", authorize("STAFF", "ORG_ADMIN"), validate(reviewSchema), controller.review);
router.patch("/:id/cancel", authorize("BORROWER"), controller.cancel);

export default router;