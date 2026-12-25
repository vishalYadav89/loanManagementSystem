import { AsyncLocalStorage } from "node:async_hooks";

export const tenantStorage = new AsyncLocalStorage();

export const getTenantId = () => tenantStorage.getStore()?.organizationId;

export const runWithTenant = (organizationId, fn) =>
  tenantStorage.run({ organizationId: String(organizationId) }, fn);