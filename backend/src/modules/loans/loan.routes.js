import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { tenantContext } from "../../middleware/tenantContext.js";
import { authorize } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../utils/AppError.js";
import { collectionsQuerySchema, createLoanSchema } from "./loan.validation.js";
import * as controller from "./loan.controller.js";

const router = Router();

router.use(authenticate, tenantContext);

router.get(
  "/collections",
  authorize("STAFF", "ORG_ADMIN"),
  (req, res, next) => {
    const result = collectionsQuerySchema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError(
          result.error.issues.map((issue) => issue.message).join(", "),
          400
        )
      );
    }
    req.collectionQuery = result.data;
    next();
  },
  controller.collections
);

router.get("/", authorize("BORROWER", "STAFF", "ORG_ADMIN"), controller.list);
router.get("/:id/emis", authorize("BORROWER", "STAFF", "ORG_ADMIN"), controller.listEmis);
router.post("/", authorize("STAFF", "ORG_ADMIN"), validate(createLoanSchema), controller.create);

export default router;
