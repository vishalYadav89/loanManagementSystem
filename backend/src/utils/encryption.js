import crypto from "node:crypto";
import { env } from "../config/env.js";

// ENCRYPTION_KEY from .env is 64 hex characters = 32 bytes
const key = Buffer.from(env.ENCRYPTION_KEY, "hex");

// Scramble text so only our server can read it back
export function encrypt(plainText) {
  const iv = crypto.randomBytes(12); // new random value every time
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((b) => b.toString("base64")).join(":");
}

export function decrypt(payload) {
  const [iv, tag, data] = payload.split(":").map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

// A fixed fingerprint of a value. Lets us check "does this PAN already exist?"
// without decrypting anything.
export const blindIndex = (value) =>
  crypto.createHmac("sha256", key).update(value).digest("hex");