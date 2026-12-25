import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.PORT = "5000";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/loan_saas_test";
process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough";
process.env.ENCRYPTION_KEY = "a".repeat(64);
process.env.SMS_PROVIDER = "msg91";
process.env.MSG91_AUTH_KEY = "test-auth-key";
process.env.MSG91_FLOW_TEMPLATE_ID = "test-flow-template";
process.env.MSG91_OTP_VARIABLE = "var1";
process.env.MSG91_COUNTRY_CODE = "91";

const { sendOtpSms } = await import("./sms.js");

test("sends OTP through the configured MSG91 Flow template", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({ type: "success" }) };
  };

  try {
    await sendOtpSms("9876543210", "123456", "borrower registration");
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(request.url, "https://control.msg91.com/api/v5/flow/");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.authkey, "test-auth-key");
  assert.deepEqual(JSON.parse(request.options.body), {
    template_id: "test-flow-template",
    short_url: "0",
    recipients: [{ mobiles: "919876543210", var1: "123456" }],
  });
});

test("surfaces MSG91 delivery failures", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ type: "error" }),
  });

  try {
    await assert.rejects(
      sendOtpSms("9876543210", "123456", "login"),
      /MSG91 OTP delivery failed \(HTTP 401\)/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
