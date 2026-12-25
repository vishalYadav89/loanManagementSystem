import { env } from "../config/env.js";

export async function sendSms(phone, message) {
  if (env.NODE_ENV !== "production") {
    console.log(`\n[DEV SMS] to ${phone}: ${message}\n`);
    return;
  }
  throw new Error("Non-OTP SMS delivery is not configured");
}

export async function sendOtpSms(phone, otp, purposeText) {
  if (env.SMS_PROVIDER === "console") {
    if (env.NODE_ENV === "production") {
      throw new Error("Set SMS_PROVIDER=msg91 to deliver OTPs in production");
    }
    console.log(
      `\n[DEV SMS] to ${phone}: Your OTP for ${purposeText} is ${otp}. It is valid for 5 minutes.\n`
    );
    return;
  }

  const response = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: {
      authkey: env.MSG91_AUTH_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      template_id: env.MSG91_FLOW_TEMPLATE_ID,
      short_url: "0",
      recipients: [
        {
          mobiles: `${env.MSG91_COUNTRY_CODE}${phone}`,
          [env.MSG91_OTP_VARIABLE]: otp,
        },
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("MSG91 returned an unreadable response while sending the OTP");
  }

  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("MSG91 returned an unreadable response while sending the OTP");
  }

  if (
    !response.ok ||
    result.type === "error" ||
    result.status === "error" ||
    result.success === false
  ) {
    throw new Error(`MSG91 OTP delivery failed (HTTP ${response.status})`);
  }
}