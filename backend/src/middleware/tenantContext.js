import { runWithTenant } from "../utils/tenantContext.js";
import { AppError } from "../utils/AppError.js";

export const tenantContext = (req, res, next) => {
  const organizationId = req.user?.organizationId;
  if (!organizationId) {
    return next(new AppError("No organization associated with this account", 403));
  }
  runWithTenant(organizationId, () => next());
};