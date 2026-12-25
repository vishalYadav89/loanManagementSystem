import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { tenantContext } from "../../middleware/tenantContext.js";
import { authorize } from "../../middleware/authorize.js";
import { createProductSchema, updateProductSchema } from "./loanProduct.validation.js";
import * as controller from "./loanProduct.controller.js";

const router = Router();

// Order matters: who are you -> which organization -> are you allowed
router.use(authenticate, tenantContext);

router.get("/", authorize("ORG_ADMIN", "STAFF", "BORROWER"), controller.list);
router.get("/:id", authorize("ORG_ADMIN", "STAFF", "BORROWER"), controller.getOne);

router.post("/", authorize("ORG_ADMIN"), validate(createProductSchema), controller.create);
router.patch("/:id", authorize("ORG_ADMIN"), validate(updateProductSchema), controller.update);

export default router;