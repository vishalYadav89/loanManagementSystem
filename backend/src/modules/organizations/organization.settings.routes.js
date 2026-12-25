import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { Organization } from "./organization.model.js";

const router = Router();

router.use(authenticate, authorize("ORG_ADMIN"));

const settingsSchema = z.object({
  emiDueDay: z.number().int().min(1, "Day must be 1 to 28").max(28, "Day must be 1 to 28"),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const org = await Organization.findById(req.user.organizationId);
    res.json({ success: true, settings: { emiDueDay: org.emiDueDay } });
  })
);

router.patch(
  "/",
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const org = await Organization.findByIdAndUpdate(
      req.user.organizationId,
      { emiDueDay: req.body.emiDueDay },
      { new: true }
    );
    res.json({ success: true, settings: { emiDueDay: org.emiDueDay } });
  })
);

export default router;