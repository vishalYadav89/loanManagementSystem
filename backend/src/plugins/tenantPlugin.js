import mongoose from "mongoose";
import { getTenantId } from "../utils/tenantContext.js";

const QUERY_OPS = [
  "find", "findOne", "findOneAndUpdate", "findOneAndDelete",
  "findOneAndReplace", "updateOne", "updateMany",
  "deleteOne", "deleteMany", "countDocuments",
];

const missingTenant = () =>
  new Error("Tenant context missing: refusing to run unscoped query");

export function tenantPlugin(schema) {
  schema.add({
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
      immutable: true,
    },
  });

  QUERY_OPS.forEach((op) => {
    schema.pre(op, async function () {
      if (this.getOptions().skipTenant) return;
      const tenantId = getTenantId();
      if (!tenantId) throw missingTenant();
      this.where({ organizationId: tenantId });
    });
  });

    schema.pre("validate", async function () {
    if (!this.isNew) return;
    const tenantId = getTenantId();
    if (!this.organizationId) {
      if (!tenantId) throw missingTenant();
      this.organizationId = tenantId;
    } else if (tenantId && String(this.organizationId) !== tenantId) {
      throw new Error("Cross-tenant write blocked");
    }
  });

  schema.pre("insertMany", async function (...args) {
    const docs = args.find(Array.isArray);
    const tenantId = getTenantId();
    if (!tenantId) throw missingTenant();
    docs.forEach((d) => {
      d.organizationId = tenantId;
    });
  });

  schema.pre("aggregate", async function () {
    if (this.options.skipTenant) return;
    const tenantId = getTenantId();
    if (!tenantId) throw missingTenant();
    this.pipeline().unshift({
      $match: { organizationId: new mongoose.Types.ObjectId(tenantId) },
    });
  });
}