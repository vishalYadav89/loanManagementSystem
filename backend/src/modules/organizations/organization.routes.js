import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { registerSchema, rejectSchema } from "./organization.validation.js";
import * as controller from "./organization.controller.js";

const router = Router();

const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10 });

// Public: anyone can register an organization
router.post("/register", registerLimiter, validate(registerSchema), controller.register);

// Org users: see their own organization (must be above "/:id")
router.get("/me", authenticate, authorize("ORG_ADMIN", "STAFF"), controller.myOrganization);

// Everything below is for the Super Admin only
router.use(authenticate, authorize("SUPER_ADMIN"));

router.get("/", controller.list);
router.get("/:id", controller.getOne);
router.patch("/:id/approve", controller.approve);
router.patch("/:id/reject", validate(rejectSchema), controller.reject);
router.patch("/:id/suspend", controller.suspend);
router.patch("/:id/reactivate", controller.reactivate);

export default router;