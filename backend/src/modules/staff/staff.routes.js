import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./staff.service.js";

const router = Router();

const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

const createSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  phone,
  email: z.string().trim().toLowerCase().email().optional(),
});

const statusSchema = z.object({ isActive: z.boolean() });

// Only the Org Admin manages staff
router.use(authenticate, authorize("ORG_ADMIN"));

router.post(
  "/",
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const staff = await service.createStaff(req.user.organizationId, req.body);
    res.status(201).json({ success: true, staff });
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const staff = await service.listStaff(req.user.organizationId);
    res.json({ success: true, staff });
  })
);

router.patch(
  "/:id/status",
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    const staff = await service.setStaffActive(
      req.user.organizationId,
      req.params.id,
      req.body.isActive
    );
    res.json({ success: true, staff });
  })
);

export default router;